import { Link } from "react-router-dom";
import { ArrowRight, Compass, Globe, Search, ShieldCheck, Star } from "lucide-react";
import { getBackdropUrl, getLanguageName } from "../services/constants.js";

/**
 * Displays a featured movie banner when real TMDB data is available,
 * or a crisp cinematic welcome hero (with zero invented movie titles) before Stage 4.
 */
export default function HeroBanner({ movie, backendStatus, metadataProvider = "none" }) {
  if (movie) {
    const backdropUrl = getBackdropUrl(movie.backdrop_path || movie.poster_path, "w1280");
    const year = movie.release_date ? String(movie.release_date).slice(0, 4) : "";
    const rating =
      typeof movie.vote_average === "number" && movie.vote_average > 0
        ? movie.vote_average.toFixed(1)
        : null;

    return (
      <section className="hero-banner" aria-label="Featured movie">
        {backdropUrl && (
          <img
            src={backdropUrl}
            alt=""
            className="hero-backdrop"
            fetchPriority="high"
            aria-hidden="true"
          />
        )}
        <div className="hero-overlay" aria-hidden="true" />
        <div className="hero-content">
          <span className="hero-eyebrow">Featured Today</span>
          <h1 className="hero-title">{movie.title}</h1>
          <div className="hero-meta-row">
            {rating && (
              <span className="hero-pill">
                <Star size={14} fill="currentColor" aria-hidden="true" />
                {rating} / 10
              </span>
            )}
            {year && <span className="hero-pill">{year}</span>}
            {movie.original_language && (
              <span className="hero-pill">{getLanguageName(movie.original_language)}</span>
            )}
          </div>
          {movie.overview && <p className="hero-overview">{movie.overview}</p>}
          <div className="hero-actions">
            <Link to={`/movie/${movie.id}`} className="btn btn-primary">
              <span>Where to Watch</span>
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
            <Link to="/search" className="btn btn-secondary">
              <Search size={16} aria-hidden="true" />
              <span>Explore More</span>
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="hero-banner hero-banner-welcome" aria-label="Welcome to CineFinder">
      <div className="hero-welcome-glow" aria-hidden="true" />
      <div className="hero-content">
        <span className="hero-eyebrow">
          <ShieldCheck size={14} aria-hidden="true" />
          Legal Movie Discovery Platform
        </span>
        <h1 className="hero-title">Discover movies and where to stream them legally.</h1>
        <p className="hero-overview">
          Browse trending cinema by language and genre, view cast and official regional watch
          providers, save titles to your personal watchlist, and track authorized downloads.
        </p>
        <div className="hero-actions">
          <Link to="/search" className="btn btn-primary">
            <Search size={16} aria-hidden="true" />
            <span>Search Movies</span>
          </Link>
          <Link to="/languages" className="btn btn-secondary">
            <Globe size={16} aria-hidden="true" />
            <span>Browse Languages</span>
          </Link>
          <Link to="/genres" className="btn btn-ghost">
            <Compass size={16} aria-hidden="true" />
            <span>Explore Genres</span>
          </Link>
        </div>

        <div className="hero-status-strip" role="status" aria-live="polite">
          <span
            className={`status-dot ${
              backendStatus === "online"
                ? metadataProvider === "tmdb"
                  ? "is-ok"
                  : "is-warn"
                : "is-off"
            }`}
            aria-hidden="true"
          />
          <span>
            {backendStatus === "checking" && "Checking backend API status…"}
            {backendStatus === "offline" &&
              "Backend API offline — start FastAPI on port 8000 to connect live data."}
            {backendStatus === "online" && metadataProvider === "none" &&
              "Backend connected · Add TMDB_ACCESS_TOKEN or OMDB_API_KEY in cinefinder-backend/.env for live movies."}
            {backendStatus === "online" && metadataProvider === "omdb" &&
              "Backend & OMDb connected · Search and movie details are live (streaming providers require TMDB)."}
            {backendStatus === "online" && metadataProvider === "tmdb" &&
              "Backend & TMDB connected · Live movie discovery is ready."}
          </span>
        </div>
      </div>
    </section>
  );
}
