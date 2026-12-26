export default function LoadingSkeleton({
  variant = "grid",
  count = 8,
  label = "Loading content",
}) {
  if (variant === "details") {
    return (
      <div className="skeleton-region">
        <p className="sr-only" role="status">
          {label}…
        </p>
        <div className="skeleton details-skeleton" aria-busy="true" inert aria-hidden="true">
          <div className="skeleton-poster skeleton-block" />
          <div className="details-skeleton-copy">
            <div className="skeleton-bar skeleton-bar-lg" />
            <div className="skeleton-bar skeleton-bar-sm" />
            <div className="skeleton-bar" />
            <div className="skeleton-bar" />
            <div className="skeleton-bar skeleton-bar-md" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="skeleton-region">
      <p className="sr-only" role="status">
        {label}…
      </p>
      <div
        className="movie-grid skeleton"
        aria-busy="true"
        inert
        aria-hidden="true"
      >
        {Array.from({ length: count }).map((_, index) => (
          <article key={index} className="movie-card skeleton-card">
            <div className="skeleton-poster skeleton-block" />
            <div className="skeleton-bar skeleton-bar-md" />
            <div className="skeleton-bar skeleton-bar-sm" />
          </article>
        ))}
      </div>
    </div>
  );
}
