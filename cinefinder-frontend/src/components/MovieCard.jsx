import { Link } from "react-router-dom";
import { Bookmark, Film, Star } from "lucide-react";
import { getGenreName, getLanguageName, getPosterUrl } from "../services/constants.js";

export default function MovieCard({ movie, isSaved = false, onToggleWatchlist }) {
  const posterUrl = getPosterUrl(movie.poster_path, "w500");
  const releaseYear = movie.release_date ? String(movie.release_date).slice(0, 4) : "—";
  const rating =
    typeof movie.vote_average === "number" && movie.vote_average > 0
      ? movie.vote_average.toFixed(1)
      : "NR";
  const languageLabel = getLanguageName(movie.original_language);
  const primaryGenre =
    movie.genres?.[0]?.name ||
    (movie.genre_ids?.[0] ? getGenreName(movie.genre_ids[0]) : null);

  return (
    <article className="movie-card">
      <div className="movie-card-poster-wrap">
        {posterUrl ? (
          <img
            src={posterUrl}
            alt={`${movie.title} poster`}
            className="movie-card-poster"
            loading="lazy"
            width="300"
            height="450"
          />
        ) : (
          <div className="movie-card-poster-fallback" aria-hidden="true">
            <Film size={28} />
            <span>No Poster</span>
          </div>
        )}

        <span className="movie-rating-pill" aria-label={`Rating ${rating} out of 10`}>
          <Star size={12} fill="currentColor" aria-hidden="true" />
          <span>{rating}</span>
        </span>

        {onToggleWatchlist && (
          <button
            type="button"
            className={`movie-save-btn ${isSaved ? "is-saved" : ""}`}
            aria-label={isSaved ? `Remove ${movie.title} from watchlist` : `Save ${movie.title} to watchlist`}
            aria-pressed={isSaved}
            onClick={() => onToggleWatchlist(movie)}
          >
            <Bookmark size={15} fill={isSaved ? "currentColor" : "none"} aria-hidden="true" />
          </button>
        )}
      </div>

      <h3 className="movie-card-title">
        <Link to={`/movie/${movie.id}`} className="card-link">
          {movie.title}
        </Link>
      </h3>

      <p className="movie-card-meta">
        <span>{releaseYear}</span>
        <span aria-hidden="true">•</span>
        <span>{languageLabel}</span>
        {primaryGenre && (
          <>
            <span aria-hidden="true">•</span>
            <span>{primaryGenre}</span>
          </>
        )}
      </p>
    </article>
  );
}
