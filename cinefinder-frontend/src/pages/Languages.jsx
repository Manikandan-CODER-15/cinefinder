import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, Globe } from "lucide-react";
import MovieGrid from "../components/MovieGrid.jsx";
import { api } from "../services/api.js";
import { LANGUAGES } from "../services/constants.js";
import { useWatchlist } from "../context/WatchlistContext.jsx";

export default function Languages() {
  const { savedIds, toggleMovie } = useWatchlist();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCode = searchParams.get("code") || "ta";
  const [languages, setLanguages] = useState(LANGUAGES);
  const [selectedCode, setSelectedCode] = useState(initialCode);
  const [page, setPage] = useState(1);
  const [movies, setMovies] = useState([]);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    api
      .getLanguages(controller.signal)
      .then((res) => {
        if (Array.isArray(res) && res.length > 0) {
          setLanguages(
            res.map((lang) => ({
              code: lang.code,
              name: lang.name,
              nativeName: lang.native_name || lang.nativeName || lang.name,
            }))
          );
        }
      })
      .catch(() => {
        // Keep static language metadata if backend is temporarily unreachable.
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const param = searchParams.get("code");
    if (param && param !== selectedCode) {
      setSelectedCode(param);
      setPage(1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const loadByLanguage = useCallback(async (code, targetPage, signal) => {
    setLoading(true);
    setError("");
    try {
      const data = await api.getMoviesByLanguage(code, targetPage, signal);
      setMovies(Array.isArray(data?.results) ? data.results : Array.isArray(data) ? data : []);
      setTotalPages(Number(data?.total_pages || 1));
    } catch (err) {
      if (err.name === "AbortError") return;
      setMovies([]);
      setError(
        err.status === 503
          ? err.message || "TMDB API credentials are not configured on the backend yet."
          : err.message || "Could not load movies for this language."
      );
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadByLanguage(selectedCode, page, controller.signal);
    return () => controller.abort();
  }, [selectedCode, page, loadByLanguage]);

  function handleSelect(code) {
    setSelectedCode(code);
    setPage(1);
    setSearchParams({ code }, { replace: true });
  }

  const activeLanguage = languages.find((l) => l.code === selectedCode) || {
    code: selectedCode,
    name: selectedCode.toUpperCase(),
  };

  function changePage(nextPage) {
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div className="page-stack">
      <header className="page-header">
        <h1>
          <Globe size={28} className="page-header-icon" aria-hidden="true" />
          Browse by Language
        </h1>
        <p className="page-subtitle">
          Discover Tamil, Telugu, Malayalam, Kannada, Hindi, English, and international cinema.
        </p>
      </header>

      <div className="pill-row" role="group" aria-label="Choose movie language">
        {languages.map((lang) => (
          <button
            key={lang.code}
            type="button"
            className={`filter-pill ${selectedCode === lang.code ? "is-active" : ""}`}
            aria-pressed={selectedCode === lang.code}
            onClick={() => handleSelect(lang.code)}
          >
            <span>{lang.name}</span>
          </button>
        ))}
      </div>

      <section className="content-section">
        <div className="section-header">
          <h2 className="section-title">{activeLanguage.name} Movies</h2>
        </div>

        <MovieGrid
          movies={movies}
          loading={loading}
          error={error}
          onRetry={() => loadByLanguage(selectedCode, page)}
          savedIds={savedIds}
          onToggleWatchlist={toggleMovie}
          emptyTitle={`No ${activeLanguage.name} movies returned`}
          emptyDescription="Once Stage 4 TMDB integration is active, matching titles will appear here."
        />

        {!loading && !error && totalPages > 1 && (
          <nav className="pagination" aria-label="Language results pagination">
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
