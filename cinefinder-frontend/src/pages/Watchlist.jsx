import { Link } from "react-router-dom";
import { Bookmark, Film, Trash2 } from "lucide-react";
import EmptyState from "../components/EmptyState.jsx";
import LoadingSkeleton from "../components/LoadingSkeleton.jsx";
import { getPosterUrl } from "../services/constants.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { useWatchlist } from "../context/WatchlistContext.jsx";

export default function Watchlist() {
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const { items, loading, error, refresh, removeMovie } = useWatchlist();

  async function handleRemove(movieId, title) {
    try {
      await removeMovie(movieId, title);
    } catch (err) {
      showToast(err.message || "Could not remove item.", { type: "error" });
    }
  }

  return (
    <div className="page-stack">
      <header className="page-header">
        <h1>
          <Bookmark size={28} className="page-header-icon" aria-hidden="true" />
          My Watchlist
        </h1>
        <p className="page-subtitle">
          Movies saved to your account persist in the database across sessions and devices.
        </p>
      </header>

      {!isAuthenticated ? (
        <EmptyState
          icon={Bookmark}
          title="Sign in to view your watchlist"
          description="Personal watchlists are stored securely per user account and persist across sessions."
          action={
            <div className="button-group">
              <Link to="/login" className="btn btn-primary btn-sm">
                Sign In
              </Link>
              <Link to="/register" className="btn btn-secondary btn-sm">
                Create Account
              </Link>
            </div>
          }
        />
      ) : loading ? (
        <LoadingSkeleton count={4} label="Loading watchlist" />
      ) : error ? (
        <EmptyState
          tone="warning"
          title="Unable to load watchlist"
          description={error}
          actionLabel="Retry"
          onAction={() => refresh()}
        />
      ) : !items.length ? (
        <EmptyState
          icon={Bookmark}
          title="Your watchlist is empty"
          description="Open any movie page or click the bookmark icon on a movie card to save what you want to watch next."
          action={
            <Link to="/search" className="btn btn-primary btn-sm">
              Discover Movies
            </Link>
          }
        />
      ) : (
        <div className="movie-grid">
          {items.map((item) => {
            const posterUrl = getPosterUrl(item.poster_path, "w500");
            return (
              <article key={item.id || item.movie_id} className="movie-card">
                <div className="movie-card-poster-wrap">
                  {posterUrl ? (
                    <img
                      src={posterUrl}
                      alt={`${item.movie_title} poster`}
                      className="movie-card-poster"
                      loading="lazy"
                    />
                  ) : (
                    <div className="movie-card-poster-fallback" aria-hidden="true">
                      <Film size={28} />
                      <span>No Poster</span>
                    </div>
                  )}
                  <button
                    type="button"
                    className="movie-save-btn is-danger"
                    aria-label={`Remove ${item.movie_title} from watchlist`}
                    onClick={() => handleRemove(item.movie_id, item.movie_title)}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                </div>
                <h3 className="movie-card-title">
                  <Link to={`/movie/${item.movie_id}`} className="card-link">
                    {item.movie_title}
                  </Link>
                </h3>
                <p className="movie-card-meta">
                  Saved {item.added_at ? new Date(item.added_at).toLocaleDateString() : "recently"}
                </p>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
