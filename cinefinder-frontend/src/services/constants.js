// Static reference metadata for navigation filters (languages, genres, regions).
// Actual movie lists and streaming availability are NEVER hardcoded here —
// they are loaded live from the FastAPI backend + TMDB API starting in Stages 3–4.

export const LANGUAGES = [
  { code: "ta", name: "Tamil", nativeName: "தமிழ்" },
  { code: "te", name: "Telugu", nativeName: "తెలుగు" },
  { code: "ml", name: "Malayalam", nativeName: "മലയാളം" },
  { code: "kn", name: "Kannada", nativeName: "ಕನ್ನಡ" },
  { code: "hi", name: "Hindi", nativeName: "हिन्दी" },
  { code: "en", name: "English", nativeName: "English" },
  { code: "ko", name: "Korean", nativeName: "한국어" },
  { code: "ja", name: "Japanese", nativeName: "日本語" },
  { code: "fr", name: "French", nativeName: "Français" },
  { code: "es", name: "Spanish", nativeName: "Español" },
];

export const GENRES = [
  { id: 28, name: "Action" },
  { id: 35, name: "Comedy" },
  { id: 53, name: "Thriller" },
  { id: 10749, name: "Romance" },
  { id: 27, name: "Horror" },
  { id: 18, name: "Drama" },
  { id: 878, name: "Science Fiction" },
  { id: 12, name: "Adventure" },
  { id: 16, name: "Animation" },
  { id: 99, name: "Documentary" },
];

export const REGIONS = [
  { code: "IN", name: "India" },
  { code: "US", name: "United States" },
  { code: "GB", name: "United Kingdom" },
  { code: "CA", name: "Canada" },
  { code: "AU", name: "Australia" },
  { code: "SG", name: "Singapore" },
  { code: "AE", name: "United Arab Emirates" },
  { code: "DE", name: "Germany" },
  { code: "FR", name: "France" },
  { code: "JP", name: "Japan" },
];

export const DEFAULT_REGION = import.meta.env.VITE_DEFAULT_REGION || "IN";

export const TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p";

export function getLanguageName(code) {
  if (!code) return "Unknown";
  const match = LANGUAGES.find((lang) => lang.code === code.toLowerCase());
  return match ? match.name : code.toUpperCase();
}

export function getGenreName(id) {
  const match = GENRES.find((genre) => String(genre.id) === String(id));
  return match ? match.name : "Movie";
}

export function getRegionName(code) {
  if (!code) return "India";
  const match = REGIONS.find((region) => region.code === code.toUpperCase());
  return match ? match.name : code.toUpperCase();
}

export function getPosterUrl(path, size = "w500") {
  if (!path) return null;
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  return `${TMDB_IMAGE_BASE}/${size}${path}`;
}

export function getBackdropUrl(path, size = "w1280") {
  if (!path) return null;
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  return `${TMDB_IMAGE_BASE}/${size}${path}`;
}
