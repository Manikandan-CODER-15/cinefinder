import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, Search as SearchIcon } from "lucide-react";
import SearchBar from "../components/SearchBar.jsx";
import MovieGrid from "../components/MovieGrid.jsx";
import EmptyState from "../components/EmptyState.jsx";
import { api } from "../services/api.js";
import { useDebounce } from "../hooks/useDebounce.js";
import { useWatchlist } from "../context/WatchlistContext.jsx";

function normalizeError(err) {
  if (err?.status === 503) {
    return err.message || "TMDB API token is not configured on the backend yet (Stage 4).";
  }
  return err?.message || "Search failed. Please try again.";
}

export default function Search() {
  const { savedIds, toggleMovie } = useWatchlist();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get("q") || "";
  const initialPage = Math.max(1, Number(searchParams.get("page") || 1));

  const [inputValue, setInputValue] = useState(initialQuery);
  const [page, setPage] = useState(initialPage);
  const [results, setResults] = useState([]);
  const [totalPages, setTotalPages] = useState(1);
  const [totalResults, setTotalResults] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const debouncedQuery = useDebounce(inputValue.trim(), 400);
  const prevQueryRef = useRef(initialQuery.trim());

  const runSearch = useCallback(async (query, targetPage, signal) => {
    if (!query) {
      setResults([]);
      setTotalPages(1);
      setTotalResults(0);
      setError("");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");
    try {
      const data = await api.searchMovies(query, targetPage, signal);
      setResults(Array.isArray(data?.results) ? data.results : Array.isArray(data) ? data : []);
      setTotalPages(Number(data?.total_pages || 1));
      setTotalResults(Number(data?.total_results ?? data?.results?.length ?? 0));
    } catch (err) {
      if (err.name === "AbortError") return;
      setResults([]);
      setError(normalizeError(err));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const paramQ = searchParams.get("q") || "";
    const paramPage = Math.max(1, Number(searchParams.get("page") || 1));
    if (paramQ && paramQ !== prevQueryRef.current && paramQ !== inputValue) {
      setInputValue(paramQ);
      setPage(paramPage);
      prevQueryRef.current = paramQ;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    let targetPage = page;
    if (debouncedQuery !== prevQueryRef.current) {
      prevQueryRef.current = debouncedQuery;
      targetPage = 1;
      if (page !== 1) {
        setPage(1);
        return;
      }
    }

    if (debouncedQuery) {
      const next = { q: debouncedQuery };
      if (targetPage > 1) next.page = String(targetPage);
      setSearchParams(next, { replace: true });
    } else if (searchParams.has("q") || searchParams.has("page")) {
      setSearchParams({}, { replace: true });
    }

    const controller = new AbortController();
    runSearch(debouncedQuery, targetPage, controller.signal);
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedQuery, page, runSearch]);

  function handleSubmit(val) {
    setInputValue(val);
    setPage(1);
  }

  function changePage(nextPage) {
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div className="page-stack">
      <header className="page-header">
        <h1>Search Movies</h1>
        <p className="page-subtitle">
          Find movies by title with live debounced search powered by the CineFinder backend API.
        </p>
      </header>

      <div className="search-page-bar">
        <SearchBar
          value={inputValue}
          onChange={setInputValue}
          onSubmit={handleSubmit}
          placeholder="Type a movie title (e.g., Interstellar, Leo, Spirited Away)..."
          autoFocus
        />
      </div>

      {!debouncedQuery ? (
        <EmptyState
          icon={SearchIcon}
          title="Start typing to search"
          description="Results update automatically after you pause typing and show release year, language, rating, and streaming availability."
        />
      ) : (
        <>
          {!loading && !error && results.length > 0 && (
            <p className="result-count">
              Showing page {page} of {totalPages} ({totalResults.toLocaleString()} matches for{" "}
              <strong>“{debouncedQuery}”</strong>)
            </p>
          )}

          <MovieGrid
            movies={results}
            loading={loading}
            error={error}
            onRetry={() => runSearch(debouncedQuery, page)}
            savedIds={savedIds}
            onToggleWatchlist={toggleMovie}
            emptyTitle={`No movies found for “${debouncedQuery}”`}
            emptyDescription="Check the spelling or try a shorter title."
          />

          {!loading && !error && totalPages > 1 && (
            <nav className="pagination" aria-label="Search results pagination">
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
        </>
      )}
    </div>
  );
}
