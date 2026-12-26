import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, LayoutGrid } from "lucide-react";
import MovieGrid from "../components/MovieGrid.jsx";
import { api } from "../services/api.js";
import { GENRES } from "../services/constants.js";
import { useWatchlist } from "../context/WatchlistContext.jsx";

export default function Genres() {
  const { savedIds, toggleMovie } = useWatchlist();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialId = Number(searchParams.get("id") || GENRES[0].id);

  const [genres, setGenres] = useState(GENRES);
  const [selectedId, setSelectedId] = useState(initialId);
  const [page, setPage] = useState(1);
  const [movies, setMovies] = useState([]);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    api
      .getGenres(controller.signal)
      .then((res) => {
        const list = Array.isArray(res?.genres) ? res.genres : Array.isArray(res) ? res : [];
        if (list.length > 0) setGenres(list);
      })
      .catch(() => {
        // Keep standard genre filter labels when backend is not yet connected.
      });
    function changePage(nextPage) {
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return () => controller.abort();
  }, []);

  useEffect(() => {
    const paramId = Number(searchParams.get("id"));
    if (paramId && paramId !== selectedId) {
      setSelectedId(paramId);
      setPage(1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const loadByGenre = useCallback(async (genreId, targetPage, signal) => {
    setLoading(true);
    setError("");
    try {
      const data = await api.getMoviesByGenre(genreId, targetPage, signal);
      setMovies(Array.isArray(data?.results) ? data.results : Array.isArray(data) ? data : []);
      setTotalPages(Number(data?.total_pages || 1));
    } catch (err) {
      if (err.name === "AbortError") return;
      setMovies([]);
      setError(
        err.status === 503
          ? err.message || "TMDB API credentials are not configured on the backend yet."
          : err.message || "Could not load movies for this genre."
      );
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadByGenre(selectedId, page, controller.signal);
    function changePage(nextPage) {
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return () => controller.abort();
  }, [selectedId, page, loadByGenre]);

  function handleSelect(id) {
    setSelectedId(id);
    setPage(1);
    setSearchParams({ id: String(id) }, { replace: true });
  }

  const activeGenre = genres.find((g) => Number(g.id) === Number(selectedId)) || {
    id: selectedId,
    name: "Selected Genre",
  };

  function changePage(nextPage) {
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div className="page-stack">
      <header className="page-header">
        <h1>
          <LayoutGrid size={28} className="page-header-icon" aria-hidden="true" />
          Browse by Genre
        </h1>
        <p className="page-subtitle">
          Filter movies across Action, Comedy, Thriller, Romance, Horror, Drama, Sci-Fi, and more.
        </p>
      </header>

      <div className="pill-row" role="group" aria-label="Choose movie genre">
        {genres.map((genre) => (
          <button
            key={genre.id}
            type="button"
            className={`filter-pill ${Number(selectedId) === Number(genre.id) ? "is-active" : ""}`}
            aria-pressed={Number(selectedId) === Number(genre.id)}
            onClick={() => handleSelect(Number(genre.id))}
          >
            {genre.name}
          </button>
        ))}
      </div>

      <section className="content-section">
        <div className="section-header">
          <h2 className="section-title">{activeGenre.name} Movies</h2>
        </div>

        <MovieGrid
          movies={movies}
          loading={loading}
          error={error}
          onRetry={() => loadByGenre(selectedId, page)}
          savedIds={savedIds}
          onToggleWatchlist={toggleMovie}
          emptyTitle={`No ${activeGenre.name} movies returned`}
          emptyDescription="Once Stage 4 TMDB integration is active, matching titles will appear here."
        />

        {!loading && !error && totalPages > 1 && (
          <nav className="pagination" aria-label="Genre results pagination">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={page <= 1}
              onClick={() => changePage(Math.max(1, page - 1))}
            >
              <ChevronLeft size={16} aria-hidden="true" />
              <span>Previous</span>
            </button>
            <span className="pagination-label">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={page >= totalPages}
              onClick={() => changePage(Math.min(totalPages, page + 1))}
            >
              <span>Next</span>
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </nav>
        )}
      </section>
    </div>
  );
}
