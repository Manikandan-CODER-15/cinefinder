// Centralized HTTP client for the CineFinder FastAPI backend.
// Secrets (such as TMDB_ACCESS_TOKEN) NEVER live in the frontend; all
// external movie requests go through this backend API.

const RAW_API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").trim().replace(/\/+$/, "");
// In local dev, leaving VITE_API_BASE_URL empty routes requests through the Vite
// proxy (/api and /health -> http://127.0.0.1:8000), which works on both desktop
// localhost AND phones on the same Wi-Fi network without CORS issues.
const API_BASE_URL = RAW_API_BASE_URL;

const TOKEN_STORAGE_KEY = "cinefinder_auth_token";

export class ApiError extends Error {
  constructor(message, { status = 0, code = "ERROR", data = null } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

export function getStoredToken() {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token) {
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Storage may be unavailable in strict private browsing modes.
  }
}

async function request(path, options = {}) {
  const {
    method = "GET",
    body,
    params,
    auth = false,
    signal,
    timeoutMs = 10000,
  } = options;

  const origin = API_BASE_URL || (typeof window !== "undefined" ? window.location.origin : "http://127.0.0.1:8000");
  const url = new URL(`${origin}${path}`);
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    });
  }

  const headers = {
    Accept: "application/json",
  };

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const token = auth ? getStoredToken() : null;
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      window.clearTimeout(timeoutId);
      throw new DOMException("Request aborted", "AbortError");
    }
    signal.addEventListener("abort", onExternalAbort, { once: true });
  }

  try {
    const response = await fetch(url.toString(), {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    const contentType = response.headers.get("content-type") || "";
    const data = contentType.includes("application/json") ? await response.json() : null;

    if (!response.ok) {
      const detail =
        (data && (data.detail || data.message)) ||
        `Request failed with status ${response.status}`;
      throw new ApiError(typeof detail === "string" ? detail : JSON.stringify(detail), {
        status: response.status,
        code: response.status === 404 ? "NOT_FOUND" : response.status === 503 ? "UNAVAILABLE" : "HTTP_ERROR",
        data,
      });
    }

    return data;
  } catch (error) {
    if (error.name === "AbortError") {
      if (signal?.aborted) throw error;
      throw new ApiError("The request timed out. Please check if the backend server is running.", {
        status: 0,
        code: "TIMEOUT",
      });
    }
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      "Could not reach the CineFinder backend API. Make sure FastAPI is running on port 8000.",
      {
        status: 0,
        code: "NETWORK_ERROR",
      }
    );
  } finally {
    window.clearTimeout(timeoutId);
    if (signal) signal.removeEventListener("abort", onExternalAbort);
  }
}

export const api = {
  baseUrl: API_BASE_URL || "same-origin proxy",

  // Health
  getHealth: (signal) => request("/health", { signal, timeoutMs: 5000 }),

  // Movies (implemented in backend Stages 3–4)
  getTrendingMovies: (params = {}, signal) =>
    request("/api/movies/trending", { params, signal }),
  getPopularMovies: (params = {}, signal) =>
    request("/api/movies/popular", { params, signal }),
  searchMovies: (query, page = 1, signal) =>
    request("/api/movies/search", { params: { query, page }, signal }),
  getMovieDetails: (movieId, signal) =>
    request(`/api/movies/${encodeURIComponent(movieId)}`, { signal }),
  getSimilarMovies: (movieId, signal) =>
    request(`/api/movies/${encodeURIComponent(movieId)}/similar`, { signal }),
  getMovieAvailability: (movieId, region = "IN", signal) =>
    request(`/api/movies/${encodeURIComponent(movieId)}/availability`, {
      params: { region },
      signal,
    }),

  // Languages & Genres
  getLanguages: (signal) => request("/api/languages", { signal }),
  getMoviesByLanguage: (languageCode, page = 1, signal) =>
    request(`/api/movies/language/${encodeURIComponent(languageCode)}`, {
      params: { page },
      signal,
    }),
  getGenres: (signal) => request("/api/genres", { signal }),
  getMoviesByGenre: (genreId, page = 1, signal) =>
    request(`/api/movies/genre/${encodeURIComponent(genreId)}`, {
      params: { page },
      signal,
    }),

  // Authentication (Stage 6)
  register: (payload) => request("/api/auth/register", { method: "POST", body: payload }),
  login: (payload) => request("/api/auth/login", { method: "POST", body: payload }),
  getMe: (signal) => request("/api/auth/me", { auth: true, signal }),

  // Watchlist (Stage 7)
  getWatchlist: (signal) => request("/api/watchlist", { auth: true, signal }),
  addToWatchlist: (movie) =>
    request("/api/watchlist", { method: "POST", body: movie, auth: true }),
  removeFromWatchlist: (movieId) =>
    request(`/api/watchlist/${encodeURIComponent(movieId)}`, {
      method: "DELETE",
      auth: true,
    }),

  // Authorized Downloads (Stage 8)
  getDownloads: (signal) => request("/api/downloads", { auth: true, signal }),
  createDownload: (payload) =>
    request("/api/downloads", { method: "POST", body: payload, auth: true }),
  getDownload: (downloadId, signal) =>
    request(`/api/downloads/${encodeURIComponent(downloadId)}`, { auth: true, signal }),
  deleteDownload: (downloadId) =>
    request(`/api/downloads/${encodeURIComponent(downloadId)}`, {
      method: "DELETE",
      auth: true,
    }),

  // User Profile (Stage 6)
  getProfile: (signal) => request("/api/users/profile", { auth: true, signal }),
  updateProfile: (payload) =>
    request("/api/users/profile", { method: "PUT", body: payload, auth: true }),
};
