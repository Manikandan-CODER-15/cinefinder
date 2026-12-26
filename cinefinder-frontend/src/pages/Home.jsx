import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Compass, Flame, Globe, Sparkles, TrendingUp } from "lucide-react";
import HeroBanner from "../components/HeroBanner.jsx";
import MovieGrid from "../components/MovieGrid.jsx";
import { api } from "../services/api.js";
import { GENRES, LANGUAGES } from "../services/constants.js";
import { useBackendHealth } from "../hooks/useBackendHealth.js";
import { useWatchlist } from "../context/WatchlistContext.jsx";

function normalizeMovieList(payload) {
  if (!payload) return [];
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload.results)) return payload.results;
  return [];
}

function getFriendlyError(err) {
  if (err?.status === 503) {
    return err.message || "TMDB API credentials are not configured on the backend yet.";
  }
  return err?.message || "Could not load movies from the backend API.";
}

export default function Home() {
  const health = useBackendHealth();
  const { savedIds, toggleMovie } = useWatchlist();
  const [trending, setTrending] = useState({ loading: true, items: [], error: "" });
  const [popular, setPopular] = useState({ loading: true, items: [], error: "" });

  const loadSections = useCallback(async (signal) => {
    setTrending((prev) => ({ ...prev, loading: true, error: "" }));
    setPopular((prev) => ({ ...prev, loading: true, error: "" }));

    const [trendingRes, popularRes] = await Promise.allSettled([
      api.getTrendingMovies({}, signal),
      api.getPopularMovies({}, signal),
    ]);

    if (signal?.aborted) return;

    if (trendingRes.status === "fulfilled") {
      setTrending({ loading: false, items: normalizeMovieList(trendingRes.value), error: "" });
    } else {
      setTrending({ loading: false, items: [], error: getFriendlyError(trendingRes.reason) });
    }

    if (popularRes.status === "fulfilled") {
      setPopular({ loading: false, items: normalizeMovieList(popularRes.value), error: "" });
    } else {
      setPopular({ loading: false, items: [], error: getFriendlyError(popularRes.reason) });
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadSections(controller.signal);
    return () => controller.abort();
  }, [loadSections]);

  const featuredMovie = trending.items[0] || popular.items[0] || null;
  const recentItems = popular.items
    .filter((movie) => movie.release_date)
    .slice()
    .sort((a, b) => String(b.release_date).localeCompare(String(a.release_date)))
    .slice(0, 6);
  const recommendedItems = popular.items
    .slice()
    .sort((a, b) => (b.vote_average || 0) - (a.vote_average || 0))
    .slice(0, 6);

  return (
    <div className="page-stack">
      <HeroBanner
        movie={featuredMovie}
        backendStatus={health.status}
        metadataProvider={health.data?.metadata_provider || (health.data?.tmdb_configured ? "tmdb" : "none")}
      />

      <section className="content-section" aria-labelledby="trending-heading">
        <div className="section-header">
          <div>
            <h2 id="trending-heading" className="section-title">
              <TrendingUp size={20} className="section-icon" aria-hidden="true" />
              Trending Movies
            </h2>
            <p className="section-subtitle">What viewers are discovering right now.</p>
          </div>
          <Link to="/search" className="section-link">
            <span>Search catalog</span>
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>

        <MovieGrid
          movies={trending.items.slice(0, 8)}
          loading={trending.loading}
          error={trending.error}
          onRetry={() => loadSections()}
          skeletonCount={4}
          savedIds={savedIds}
          onToggleWatchlist={toggleMovie}
          emptyTitle="No trending movies returned"
          emptyDescription="Once TMDB credentials are configured in Stage 4, live trending titles appear here."
        />
      </section>

      <section className="content-section" aria-labelledby="popular-heading">
        <div className="section-header">
          <div>
            <h2 id="popular-heading" className="section-title">
              <Flame size={20} className="section-icon" aria-hidden="true" />
              Popular Movies
            </h2>
            <p className="section-subtitle">High-interest titles across global cinema.</p>
          </div>
          <Link to="/genres" className="section-link">
            <span>Browse genres</span>
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>

        <MovieGrid
          movies={popular.items.slice(0, 8)}
          loading={popular.loading}
          error={popular.error}
          onRetry={() => loadSections()}
          skeletonCount={4}
          savedIds={savedIds}
          onToggleWatchlist={toggleMovie}
          emptyTitle="No popular movies returned"
          emptyDescription="Connect your TMDB access token in Stage 4 to populate popular releases."
        />
      </section>

      {recentItems.length > 0 && (
        <section className="content-section" aria-labelledby="recent-heading">
          <div className="section-header">
            <h2 id="recent-heading" className="section-title">
              Recently Released
            </h2>
          </div>
          <MovieGrid
            movies={recentItems}
            savedIds={savedIds}
            onToggleWatchlist={toggleMovie}
          />
        </section>
      )}

      <section className="content-section" aria-labelledby="languages-heading">
        <div className="section-header">
          <div>
            <h2 id="languages-heading" className="section-title">
              <Globe size={20} className="section-icon" aria-hidden="true" />
              Browse by Language
            </h2>
            <p className="section-subtitle">Explore Tamil, Telugu, Malayalam, Kannada, Hindi, English, and more.</p>
          </div>
          <Link to="/languages" className="section-link">
            <span>All languages</span>
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>

        <div className="chip-grid">
          {LANGUAGES.slice(0, 7).map((lang) => (
            <Link
              key={lang.code}
              to={`/languages?code=${encodeURIComponent(lang.code)}`}
              className="browse-tile"
            >
              <span className="browse-tile-title">{lang.name}</span>
              <span className="browse-tile-sub">{lang.nativeName}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="content-section" aria-labelledby="genres-heading">
        <div className="section-header">
          <div>
            <h2 id="genres-heading" className="section-title">
              <Compass size={20} className="section-icon" aria-hidden="true" />
              Browse by Genre
            </h2>
            <p className="section-subtitle">Jump straight into the mood you want to watch.</p>
          </div>
          <Link to="/genres" className="section-link">
            <span>All genres</span>
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>

        <div className="pill-row">
          {GENRES.map((genre) => (
            <Link
              key={genre.id}
              to={`/genres?id=${encodeURIComponent(genre.id)}`}
              className="filter-pill"
            >
              {genre.name}
            </Link>
          ))}
        </div>
      </section>

      {recommendedItems.length > 0 && (
        <section className="content-section" aria-labelledby="recommended-heading">
          <div className="section-header">
            <h2 id="recommended-heading" className="section-title">
              <Sparkles size={20} className="section-icon" aria-hidden="true" />
              Top Rated Picks
            </h2>
          </div>
          <MovieGrid
            movies={recommendedItems}
            savedIds={savedIds}
            onToggleWatchlist={toggleMovie}
          />
        </section>
      )}
    </div>
  );
}
