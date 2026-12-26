import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../services/api.js";
import { useAuth } from "./AuthContext.jsx";
import { useToast } from "./ToastContext.jsx";

const WatchlistContext = createContext(null);

export function WatchlistProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(
    async (signal) => {
      if (!isAuthenticated) {
        setItems([]);
        setError("");
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");
      try {
        const data = await api.getWatchlist(signal);
        setItems(Array.isArray(data) ? data : []);
      } catch (err) {
        if (err.name === "AbortError") return;
        setError(err.message || "Could not load your watchlist.");
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [isAuthenticated]
  );

  useEffect(() => {
    const controller = new AbortController();
    refresh(controller.signal);
    return () => controller.abort();
  }, [refresh]);

  const savedIds = useMemo(() => new Set(items.map((item) => item.movie_id)), [items]);

  const removeMovie = useCallback(
    async (movieId, title = "Movie") => {
      await api.removeFromWatchlist(movieId);
      setItems((prev) => prev.filter((item) => item.movie_id !== movieId));
      showToast(`Removed “${title}” from your watchlist.`, { type: "info" });
    },
    [showToast]
  );

  const toggleMovie = useCallback(
    async (movie) => {
      if (!isAuthenticated) {
        showToast("Sign in to save movies to your personal watchlist.", { type: "info" });
        navigate("/login");
        return false;
      }

      const movieId = movie.id ?? movie.movie_id;
      const movieTitle = movie.title ?? movie.movie_title ?? "Untitled";
      if (!movieId) return false;

      try {
        if (savedIds.has(movieId)) {
          await removeMovie(movieId, movieTitle);
          return false;
        }

        const created = await api.addToWatchlist({
          movie_id: movieId,
          movie_title: movieTitle,
          poster_path: movie.poster_path || null,
        });
        setItems((prev) => [created, ...prev.filter((item) => item.movie_id !== movieId)]);
        showToast(`Saved “${movieTitle}” to your watchlist.`, { type: "success" });
        return true;
      } catch (err) {
        showToast(err.message || "Could not update your watchlist.", { type: "error" });
        return savedIds.has(movieId);
      }
    },
    [isAuthenticated, navigate, removeMovie, savedIds, showToast]
  );

  const value = useMemo(
    () => ({
      items,
      savedIds,
      count: items.length,
      loading,
      error,
      refresh,
      toggleMovie,
      removeMovie,
    }),
    [items, savedIds, loading, error, refresh, toggleMovie, removeMovie]
  );

  return <WatchlistContext.Provider value={value}>{children}</WatchlistContext.Provider>;
}

export function useWatchlist() {
  const ctx = useContext(WatchlistContext);
  if (!ctx) {
    throw new Error("useWatchlist must be used within WatchlistProvider");
  }
  return ctx;
}
