import { useState } from "react";
import { Search, X } from "lucide-react";

export default function SearchBar({
  value,
  onChange,
  onSubmit,
  placeholder = "Search movies by title...",
  autoFocus = false,
  compact = false,
  ariaLabel = "Search movies",
}) {
  const [focused, setFocused] = useState(false);

  function handleSubmit(event) {
    event.preventDefault();
    if (onSubmit) onSubmit(value);
  }

  return (
    <form
      className={`search-bar ${compact ? "search-bar-compact" : ""} ${focused ? "is-focused" : ""}`}
      role="search"
      onSubmit={handleSubmit}
    >
      <Search size={compact ? 16 : 19} className="search-bar-icon" aria-hidden="true" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        autoFocus={autoFocus}
        autoComplete="off"
      />
      {value && (
        <button
          type="button"
          className="search-bar-clear"
          aria-label="Clear search"
          onClick={() => onChange("")}
        >
          <X size={15} aria-hidden="true" />
        </button>
      )}
    </form>
  );
}
