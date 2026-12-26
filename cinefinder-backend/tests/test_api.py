"""End-to-end API tests for CineFinder backend (stdlib unittest, isolated temp DB)."""

from __future__ import annotations

import os
import tempfile
import unittest
from unittest.mock import patch

import httpx
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

from app.config import Settings
from app.database import Base, get_db
from app.main import app
from app.models.user import User
from app.services import omdb, tmdb


class CineFinderApiTestCase(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
        self._tmp.close()
        self.engine = create_engine(
            f"sqlite:///{self._tmp.name}",
            connect_args={"check_same_thread": False},
        )

        @event.listens_for(self.engine, "connect")
        def _fk_on(dbapi_conn, _rec) -> None:
            cursor = dbapi_conn.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()

        Base.metadata.create_all(bind=self.engine)
        self.SessionLocal = sessionmaker(bind=self.engine)

        def override_get_db():
            db = self.SessionLocal()
            try:
                yield db
            finally:
                db.close()

        app.dependency_overrides[get_db] = override_get_db
        self.client = TestClient(app)
        tmdb.clear_tmdb_cache()
        omdb.clear_omdb_cache()

    def tearDown(self) -> None:
        app.dependency_overrides.clear()
        tmdb.clear_tmdb_cache()
        omdb.clear_omdb_cache()
        self.engine.dispose()
        if os.path.exists(self._tmp.name):
            os.unlink(self._tmp.name)

    def _register(self, username: str, email: str, password: str = "StrongPass123!") -> dict:
        res = self.client.post(
            "/api/auth/register",
            json={
                "username": username,
                "email": email,
                "password": password,
                "preferred_language": "ta",
                "preferred_region": "in",
            },
        )
        self.assertEqual(res.status_code, 201, res.text)
        return res.json()

    def test_health_and_catalog_metadata(self) -> None:
        root = self.client.get("/")
        self.assertEqual(root.status_code, 200)
        self.assertEqual(root.json()["version"], "1.0.0")

        health = self.client.get("/health")
        self.assertEqual(health.status_code, 200)
        self.assertEqual(health.json()["status"], "ok")
        self.assertEqual(health.json()["database"], "connected")

        langs = self.client.get("/api/languages")
        self.assertEqual(langs.status_code, 200)
        self.assertGreaterEqual(len(langs.json()), 6)

        genres = self.client.get("/api/genres")
        self.assertEqual(genres.status_code, 200)
        self.assertGreaterEqual(len(genres.json()), 10)

    def test_auth_and_profile_flow(self) -> None:
        reg = self._register("alice", "Alice@Example.com")
        self.assertEqual(reg["user"]["email"], "alice@example.com")
        self.assertEqual(reg["user"]["preferred_region"], "IN")
        self.assertNotIn("hashed_password", reg["user"])
        token = reg["access_token"]

        db = self.SessionLocal()
        try:
            stored = db.query(User).filter_by(email="alice@example.com").one()
            self.assertTrue(stored.hashed_password.startswith("$2b$"))
            self.assertNotEqual(stored.hashed_password, "StrongPass123!")
        finally:
            db.close()

        dup = self.client.post(
            "/api/auth/register",
            json={"username": "alice2", "email": "alice@example.com", "password": "StrongPass123!"},
        )
        self.assertEqual(dup.status_code, 409)

        self.assertEqual(
            self.client.post(
                "/api/auth/login",
                json={"email": "alice@example.com", "password": "WrongPassword"},
            ).status_code,
            401,
        )
        login_ok = self.client.post(
            "/api/auth/login",
            json={"email": "alice@example.com", "password": "StrongPass123!"},
        )
        self.assertEqual(login_ok.status_code, 200)

        self.assertEqual(self.client.get("/api/auth/me").status_code, 401)
        self.assertEqual(
            self.client.get("/api/auth/me", headers={"Authorization": "Bearer bad.token"}).status_code,
            401,
        )

        headers = {"Authorization": f"Bearer {token}"}
        me = self.client.get("/api/auth/me", headers=headers)
        self.assertEqual(me.status_code, 200)
        self.assertEqual(me.json()["username"], "alice")

        upd = self.client.put(
            "/api/users/profile",
            json={"preferred_language": "ml", "preferred_region": "us"},
            headers=headers,
        )
        self.assertEqual(upd.status_code, 200)
        self.assertEqual(upd.json()["preferred_language"], "ml")
        self.assertEqual(upd.json()["preferred_region"], "US")

        self._register("bob", "bob@example.com")
        conflict = self.client.put(
            "/api/users/profile",
            json={"username": "bob"},
            headers=headers,
        )
        self.assertEqual(conflict.status_code, 409)

    def test_watchlist_crud_and_isolation(self) -> None:
        self.assertEqual(self.client.get("/api/watchlist").status_code, 401)
        tok_a = self._register("user_a", "a@example.com")["access_token"]
        tok_b = self._register("user_b", "b@example.com")["access_token"]
        ha = {"Authorization": f"Bearer {tok_a}"}
        hb = {"Authorization": f"Bearer {tok_b}"}

        added = self.client.post(
            "/api/watchlist",
            json={"movie_id": 550, "movie_title": "Sample Film", "poster_path": "/p.jpg"},
            headers=ha,
        )
        self.assertEqual(added.status_code, 201)
        self.assertEqual(
            self.client.post(
                "/api/watchlist",
                json={"movie_id": 550, "movie_title": "Sample Film"},
                headers=ha,
            ).status_code,
            409,
        )
        self.assertEqual(len(self.client.get("/api/watchlist", headers=ha).json()), 1)
        self.assertEqual(self.client.get("/api/watchlist", headers=hb).json(), [])
        self.assertEqual(self.client.delete("/api/watchlist/550", headers=hb).status_code, 404)
        self.assertEqual(self.client.delete("/api/watchlist/550", headers=ha).status_code, 204)
        self.assertEqual(self.client.get("/api/watchlist", headers=ha).json(), [])

    def test_downloads_compliance_and_isolation(self) -> None:
        self.assertEqual(self.client.get("/api/downloads").status_code, 401)
        tok_a = self._register("dl_a", "dla@example.com")["access_token"]
        tok_b = self._register("dl_b", "dlb@example.com")["access_token"]
        ha = {"Authorization": f"Bearer {tok_a}"}
        hb = {"Authorization": f"Bearer {tok_b}"}

        for bad_ref in [
            "https://example.com/movie.mp4",
            "http://example.com/video",
            "magnet:?xt=urn:btih:1234",
            "javascript:alert(1)",
        ]:
            res = self.client.post(
                "/api/downloads",
                json={"movie_id": 550, "movie_title": "Film", "authorized_asset_reference": bad_ref},
                headers=ha,
            )
            self.assertEqual(res.status_code, 400, bad_ref)

        gated = self.client.post(
            "/api/downloads",
            json={
                "movie_id": 550,
                "movie_title": "Film",
                "authorized_asset_reference": "licensed-asset-001",
            },
            headers=ha,
        )
        self.assertEqual(gated.status_code, 403)

        with patch("app.services.download_service.is_authorized_provider_configured", return_value=True):
            created = self.client.post(
                "/api/downloads",
                json={
                    "movie_id": 550,
                    "movie_title": "Film",
                    "authorized_asset_reference": "licensed-asset-001",
                    "file_size": "1.1 GB",
                },
                headers=ha,
            )
            self.assertEqual(created.status_code, 201)
            rec_id = created.json()["id"]
            self.assertEqual(self.client.get(f"/api/downloads/{rec_id}", headers=hb).status_code, 404)
            self.assertEqual(self.client.delete(f"/api/downloads/{rec_id}", headers=hb).status_code, 404)
            self.assertEqual(self.client.get(f"/api/downloads/{rec_id}", headers=ha).status_code, 200)
            self.assertEqual(self.client.delete(f"/api/downloads/{rec_id}", headers=ha).status_code, 204)

    def test_tmdb_routes_mocked_and_errors(self) -> None:
        calls = {"count": 0}
        mock_settings = Settings(tmdb_access_token="unit_test_dummy_token")

        def handler(request: httpx.Request) -> httpx.Response:
            calls["count"] += 1
            path = request.url.path
            if path.endswith("/trending/movie/week") or path.endswith("/movie/popular"):
                return httpx.Response(
                    200,
                    json={
                        "page": 1,
                        "total_pages": 2,
                        "total_results": 2,
                        "results": [{"id": 101, "title": "Mock Title", "original_language": "ta"}],
                    },
                )
            if path.endswith("/search/movie"):
                return httpx.Response(
                    200,
                    json={"page": 1, "total_pages": 1, "total_results": 0, "results": []},
                )
            if path.endswith("/movie/101/watch/providers"):
                return httpx.Response(
                    200,
                    json={
                        "results": {
                            "IN": {
                                "link": "https://www.themoviedb.org/movie/101/watch?locale=IN",
                                "flatrate": [
                                    {"provider_id": 8, "provider_name": "Demo Stream", "logo_path": "/l.png"}
                                ],
                            },
                            "US": {"link": "javascript:alert(1)", "rent": [{"provider_id": 2, "provider_name": "Bad"}]},
                        }
                    },
                )
            if path.endswith("/movie/101"):
                return httpx.Response(
                    200,
                    json={
                        "id": 101,
                        "title": "Mock Title",
                        "runtime": 135,
                        "credits": {
                            "cast": [{"id": 1, "name": "Lead Actor", "character": "Hero"}],
                            "crew": [{"job": "Director", "name": "Film Director"}],
                        },
                    },
                )
            if path.endswith("/movie/999999"):
                return httpx.Response(404)
            return httpx.Response(200, json={"page": 1, "total_pages": 1, "total_results": 0, "results": []})

        tmdb._http_client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
        with patch("app.services.tmdb.get_settings", return_value=mock_settings), patch(
            "app.routers.movies.get_settings", return_value=mock_settings
        ):
            r1 = self.client.get("/api/movies/trending")
            r2 = self.client.get("/api/movies/trending")
            self.assertEqual(r1.status_code, 200)
            self.assertEqual(r2.status_code, 200)
            self.assertEqual(r1.json()["results"][0]["title"], "Mock Title")
            self.assertEqual(calls["count"], 1)  # TTL cache hit confirmed

            self.assertEqual(self.client.get("/api/movies/popular").status_code, 200)
            self.assertEqual(self.client.get("/api/movies/search?query=test").status_code, 200)
            self.assertEqual(self.client.get("/api/movies/search?query=%20%20").status_code, 400)
            self.assertEqual(self.client.get("/api/movies/notanid").status_code, 422)

            details = self.client.get("/api/movies/101")
            self.assertEqual(details.status_code, 200)
            self.assertEqual(details.json()["director"], "Film Director")

            self.assertEqual(self.client.get("/api/movies/999999").status_code, 404)

            avail_in = self.client.get("/api/movies/101/availability?region=IN")
            self.assertEqual(avail_in.status_code, 200)
            self.assertEqual(len(avail_in.json()["flatrate"]), 1)

            avail_us = self.client.get("/api/movies/101/availability?region=US")
            self.assertEqual(avail_us.status_code, 200)
            self.assertIsNone(avail_us.json()["link"])  # unsafe link stripped

        tmdb._http_client = None

    def test_omdb_fallback_search_and_details(self) -> None:
        omdb_settings = Settings(tmdb_access_token="", omdb_api_key="test_omdb_key")
        encoded_id = omdb.imdb_id_to_movie_id("tt0133093")
        self.assertEqual(omdb.movie_id_to_imdb_id(encoded_id), "tt0133093")

        def handler(request: httpx.Request) -> httpx.Response:
            if "s" in request.url.params:
                return httpx.Response(
                    200,
                    json={
                        "Response": "True",
                        "totalResults": "1",
                        "Search": [
                            {
                                "Title": "The Matrix",
                                "Year": "1999",
                                "imdbID": "tt0133093",
                                "Poster": "https://example.com/matrix.jpg",
                            }
                        ],
                    },
                )
            return httpx.Response(
                200,
                json={
                    "Response": "True",
                    "Title": "The Matrix",
                    "Year": "1999",
                    "Released": "31 Mar 1999",
                    "Runtime": "136 min",
                    "Genre": "Action, Sci-Fi",
                    "Director": "Lana Wachowski",
                    "Actors": "Keanu Reeves, Laurence Fishburne",
                    "Plot": "Reality is not what it seems.",
                    "Language": "English",
                    "imdbRating": "8.7",
                    "imdbVotes": "2,000,000",
                    "Poster": "https://example.com/matrix.jpg",
                },
            )

        omdb._http_client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
        with patch("app.services.omdb.get_settings", return_value=omdb_settings), patch(
            "app.routers.movies.get_settings", return_value=omdb_settings
        ):
            search = self.client.get("/api/movies/search?query=matrix")
            self.assertEqual(search.status_code, 200)
            self.assertEqual(search.json()["results"][0]["id"], encoded_id)
            self.assertEqual(search.json()["results"][0]["title"], "The Matrix")

            details = self.client.get(f"/api/movies/{encoded_id}")
            self.assertEqual(details.status_code, 200)
            self.assertEqual(details.json()["runtime"], 136)
            self.assertEqual(details.json()["director"], "Lana Wachowski")
            self.assertAlmostEqual(details.json()["vote_average"], 8.7)

            avail = self.client.get(f"/api/movies/{encoded_id}/availability?region=IN")
            self.assertEqual(avail.status_code, 200)
            self.assertEqual(avail.json()["providers"], [])

            trending = self.client.get("/api/movies/trending")
            self.assertEqual(trending.status_code, 503)

        omdb._http_client = None


if __name__ == "__main__":
    unittest.main()
