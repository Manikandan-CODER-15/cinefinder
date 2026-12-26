import MovieCard from "./MovieCard.jsx";
import LoadingSkeleton from "./LoadingSkeleton.jsx";
import EmptyState from "./EmptyState.jsx";

export default function MovieGrid({
  movies = [],
  loading = false,
  error = "",
  onRetry,
  emptyTitle = "No movies to display",
  emptyDescription = "Try a different filter or check back once the backend movie catalog is connected.",
  emptyAction,
  skeletonCount = 8,
  savedIds,
  onToggleWatchlist,
}) {
  if (loading) {
    return <LoadingSkeleton variant="grid" count={skeletonCount} label="Loading movies" />;
  }

  if (error) {
    return (
      <EmptyState
        tone="warning"
        title="Unable to load movies"
        description={error}
        actionLabel={onRetry ? "Try again" : undefined}
        onAction={onRetry}
      />
    );
  }

  if (!movies.length) {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        action={emptyAction}
      />
    );
  }

  return (
    <div className="movie-grid">
      {movies.map((movie) => (
        <MovieCard
          key={movie.id}
          movie={movie}
          isSaved={savedIds ? savedIds.has(movie.id) : false}
          onToggleWatchlist={onToggleWatchlist}
        />
      ))}
    </div>
  );
}
