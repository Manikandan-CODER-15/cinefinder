import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Bookmark,
  Calendar,
  Clock,
  Film,
  Globe,
  Star,
  Tv,
} from "lucide-react";
import LoadingSkeleton from "../components/LoadingSkeleton.jsx";
import EmptyState from "../components/EmptyState.jsx";
import ProviderCard from "../components/ProviderCard.jsx";
import MovieGrid from "../components/MovieGrid.jsx";
import { api } from "../services/api.js";
import {
  REGIONS,
  getBackdropUrl,
  getLanguageName,
  getPosterUrl,
  getRegionName,
} from "../services/constants.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useWatchlist } from "../context/WatchlistContext.jsx";

function flattenProviders(availability) {
  if (!availability) return [];
  if (Array.isArray(availability.providers)) return availability.providers;

  const list = [];
  const buckets = [
    { key: "flatrate", type: "flatrate" },
    { key: "free", type: "free" },
    { key: "ads", type: "ads" },
    { key: "rent", type: "rent" },
    { key: "buy", type: "buy" },
  ];

  buckets.forEach(({ key, type }) => {
    const entries = availability[key];
    if (Array.isArray(entries)) {
      entries.forEach((item) => {
        list.push({
          ...item,
          type,
          link: item.link || availability.link || null,
        });
      });
    }
  });
  return list;
}

export default function MovieDetails() {
  const { movieId } = useParams();
  const { region: preferredRegion } = useAuth();
  const { savedIds, toggleMovie } = useWatchlist();

  const [selectedRegion, setSelectedRegion] = useState(preferredRegion);
  const [movie, setMovie] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [availability, setAvailability] = useState(null);
  const [availLoading, setAvailLoading] = useState(false);
  const [availError, setAvailError] = useState("");
  const [similar, setSimilar] = useState([]);
  const [saving, setSaving] = useState(false);

  const saved = movie ? savedIds.has(movie.id) : false;

  useEffect(() => {
    setSelectedRegion(preferredRegion);
  }, [preferredRegion]);

  const loadMovie = useCallback(async (signal) => {
    setLoading(true);
    setError("");
    try {
      const data = await api.getMovieDetails(movieId, signal);
      setMovie(data);
    } catch (err) {
      if (err.name === "AbortError") return;
      setMovie(null);
      setError(
        err.status === 404
          ? "Movie details endpoint is not active yet. It will be connected in Stages 3–4."
          : err.message || "Could not load movie details."
      );
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [movieId]);

  useEffect(() => {
    const controller = new AbortController();
    loadMovie(controller.signal);

    api
      .getSimilarMovies(movieId, controller.signal)
      .then((res) => {
        setSimilar(Array.isArray(res?.results) ? res.results : Array.isArray(res) ? res : []);
      })
      .catch(() => {
        setSimilar([]);
      });

    return () => controller.abort();
  }, [movieId, loadMovie]);

  const loadAvailability = useCallback(
    async (signal) => {
      setAvailLoading(true);
      setAvailError("");
      try {
        const res = await api.getMovieAvailability(movieId, selectedRegion, signal);
        setAvailability(res);
      } catch (err) {
        if (err.name === "AbortError") return;
        setAvailability(null);
        setAvailError(err.message || "Could not load streaming availability.");
      } finally {
        if (!signal?.aborted) setAvailLoading(false);
      }
    },
    [movieId, selectedRegion]
  );

  useEffect(() => {
    const controller = new AbortController();
    loadAvailability(controller.signal);
    return () => controller.abort();
  }, [loadAvailability]);

  async function handleWatchlistToggle() {
    if (!movie) return;
    setSaving(true);
    try {
      await toggleMovie(movie);
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="page-stack">
        <Link to="/" className="back-link">
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Back to Home</span>
        </Link>
        <LoadingSkeleton variant="details" label="Loading movie details" />
      </div>
    );
  }

  if (error || !movie) {
    return (
      <div className="page-stack">
        <Link to="/" className="back-link">
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Back to Home</span>
        </Link>
        <EmptyState
          tone="warning"
          title="Movie details unavailable"
          description={error || "We could not find this movie."}
          action={
            <div className="button-group">
              <button type="button" className="btn btn-primary btn-sm" onClick={() => loadMovie()}>
                Retry
              </button>
              <Link to="/search" className="btn btn-secondary btn-sm">
                Search Movies
              </Link>
            </div>
          }
        />
      </div>
    );
  }

  const posterUrl = getPosterUrl(movie.poster_path, "w500");
  const backdropUrl = getBackdropUrl(movie.backdrop_path, "w1280");
  const providers = flattenProviders(availability);
  const cast = Array.isArray(movie.cast) ? movie.cast.slice(0, 10) : [];
  const runtimeText = movie.runtime ? `${movie.runtime} min` : "Runtime N/A";
  const ratingText =
    typeof movie.vote_average === "number" && movie.vote_average > 0
      ? movie.vote_average.toFixed(1)
      : "NR";

  return (
    <div className="page-stack">
      <Link to="/" className="back-link">
        <ArrowLeft size={16} aria-hidden="true" />
        <span>Back to Discover</span>
      </Link>

      <section className="details-hero">
        {backdropUrl && (
          <img
            src={backdropUrl}
            alt=""
            className="details-backdrop"
            aria-hidden="true"
            fetchPriority="high"
          />
        )}
        <div className="details-hero-overlay" aria-hidden="true" />

        <div className="details-hero-grid">
          <div className="details-poster-box">
            {posterUrl ? (
              <img
                src={posterUrl}
                alt={`${movie.title} poster`}
                className="details-poster"
                width="320"
                height="480"
              />
            ) : (
              <div className="movie-card-poster-fallback" aria-hidden="true">
                <Film size={36} />
                <span>No Poster</span>
              </div>
            )}
          </div>

          <div className="details-info">
            <h1 className="details-title">{movie.title}</h1>
            {movie.tagline && <p className="details-tagline">{movie.tagline}</p>}

            <div className="hero-meta-row">
              <span className="hero-pill">
                <Star size={14} fill="currentColor" aria-hidden="true" />
                {ratingText} / 10
              </span>
              {movie.release_date && (
                <span className="hero-pill">
                  <Calendar size={14} aria-hidden="true" />
                  {movie.release_date}
                </span>
              )}
              <span className="hero-pill">
                <Clock size={14} aria-hidden="true" />
                {runtimeText}
              </span>
              {movie.original_language && (
                <span className="hero-pill">
                  <Globe size={14} aria-hidden="true" />
                  {getLanguageName(movie.original_language)}
                </span>
              )}
            </div>

            {Array.isArray(movie.genres) && movie.genres.length > 0 && (
              <div className="pill-row">
                {movie.genres.map((genre) => (
                  <Link
                    key={genre.id}
                    to={`/genres?id=${encodeURIComponent(genre.id)}`}
                    className="filter-pill filter-pill-sm"
                  >
                    {genre.name}
                  </Link>
                ))}
              </div>
            )}

            {movie.overview && <p className="details-overview">{movie.overview}</p>}

            <div className="details-meta-grid">
              {movie.director && (
                <div>
                  <span className="meta-label">Director</span>
                  <span className="meta-value">{movie.director}</span>
                </div>
              )}
              {Array.isArray(movie.production_companies) && movie.production_companies.length > 0 && (
                <div>
                  <span className="meta-label">Production</span>
                  <span className="meta-value">
                    {movie.production_companies
                      .map((c) => (typeof c === "string" ? c : c.name))
                      .slice(0, 3)
                      .join(", ")}
                  </span>
                </div>
              )}
            </div>

            <div className="hero-actions">
              <button
                type="button"
                className={`btn ${saved ? "btn-secondary" : "btn-primary"}`}
                onClick={handleWatchlistToggle}
                disabled={saving}
              >
                <Bookmark size={16} fill={saved ? "currentColor" : "none"} aria-hidden="true" />
                <span>{saved ? "Saved in Watchlist" : "Add to Watchlist"}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="content-section" aria-labelledby="where-to-watch-heading">
        <div className="section-header">
          <div>
            <h2 id="where-to-watch-heading" className="section-title">
              <Tv size={20} className="section-icon" aria-hidden="true" />
              Where to Watch
            </h2>
            <p className="section-subtitle">
              Official streaming availability in {getRegionName(selectedRegion)}. Streaming links
              open the provider’s official platform and are not direct downloadable files.
            </p>
          </div>
          <label className="inline-select">
            <span className="sr-only">Select region</span>
            <select
              value={selectedRegion}
              onChange={(e) => setSelectedRegion(e.target.value)}
            >
              {REGIONS.map((region) => (
                <option key={region.code} value={region.code}>
                  {region.name} ({region.code})
                </option>
              ))}
            </select>
          </label>
        </div>

        {availLoading ? (
          <p className="muted-copy">Checking official streaming providers…</p>
        ) : availError ? (
          <EmptyState
            tone="warning"
            icon={Tv}
            title="Unable to check streaming availability"
            description={availError}
            actionLabel="Retry"
            onAction={() => loadAvailability()}
          />
        ) : providers.length > 0 ? (
          <>
            <div className="provider-grid">
              {providers.map((provider, index) => (
                <ProviderCard
                  key={`${provider.provider_id || provider.provider_name}-${provider.type}-${index}`}
                  provider={provider}
                />
              ))}
            </div>
            {availability?.attribution && (
              <p className="muted-copy">{availability.attribution}</p>
            )}
          </>
        ) : (
          <EmptyState
            icon={Tv}
            title={`No provider listings found for ${getRegionName(selectedRegion)}`}
            description="Availability varies by region and licensing agreements. CineFinder never invents streaming links."
          />
        )}
      </section>

      {cast.length > 0 && (
        <section className="content-section" aria-labelledby="cast-heading">
          <h2 id="cast-heading" className="section-title">Top Cast</h2>
          <div className="cast-grid">
            {cast.map((person) => (
              <article key={person.id || person.name} className="cast-card">
                <strong>{person.name}</strong>
                {person.character && <span>{person.character}</span>}
              </article>
            ))}
          </div>
        </section>
      )}

      {similar.length > 0 && (
        <section className="content-section" aria-labelledby="similar-heading">
          <h2 id="similar-heading" className="section-title">Similar Movies</h2>
          <MovieGrid
            movies={similar.slice(0, 8)}
            savedIds={savedIds}
            onToggleWatchlist={toggleMovie}
          />
        </section>
      )}
    </div>
  );
}
