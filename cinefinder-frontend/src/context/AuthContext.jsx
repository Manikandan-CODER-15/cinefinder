import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, getStoredToken, setStoredToken } from "../services/api.js";
import { DEFAULT_REGION } from "../services/constants.js";

const PREFS_STORAGE_KEY = "cinefinder_preferences";
const AuthContext = createContext(null);

function loadLocalPreferences() {
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return { preferred_language: "en", preferred_region: DEFAULT_REGION };
    const parsed = JSON.parse(raw);
    return {
      preferred_language: parsed.preferred_language || "en",
      preferred_region: parsed.preferred_region || DEFAULT_REGION,
    };
  } catch {
    return { preferred_language: "en", preferred_region: DEFAULT_REGION };
  }
}

function saveLocalPreferences(prefs) {
  try {
    window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => getStoredToken());
  const [user, setUser] = useState(null);
  const [preferences, setPreferences] = useState(loadLocalPreferences);
  const [loading, setLoading] = useState(Boolean(getStoredToken()));

  useEffect(() => {
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    const controller = new AbortController();

    async function hydrateUser() {
      setLoading(true);
      try {
        const me = await api.getMe(controller.signal);
        if (!cancelled && me) {
          setUser(me);
          if (me.preferred_language || me.preferred_region) {
            const nextPrefs = {
              preferred_language: me.preferred_language || preferences.preferred_language,
              preferred_region: me.preferred_region || preferences.preferred_region,
            };
            setPreferences(nextPrefs);
            saveLocalPreferences(nextPrefs);
          }
        }
      } catch (err) {
        if (!cancelled && (err.status === 401 || err.status === 403)) {
          setStoredToken(null);
          setToken(null);
          setUser(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    hydrateUser();
    return () => {
      cancelled = true;
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const login = useCallback(async (credentials) => {
    const response = await api.login(credentials);
    if (response?.access_token) {
      setStoredToken(response.access_token);
      setToken(response.access_token);
    }
    if (response?.user) {
      setUser(response.user);
      const nextPrefs = {
        preferred_language: response.user.preferred_language || "en",
        preferred_region: response.user.preferred_region || DEFAULT_REGION,
      };
      setPreferences(nextPrefs);
      saveLocalPreferences(nextPrefs);
    }
    return response;
  }, []);

  const register = useCallback(async (payload) => {
    const response = await api.register(payload);
    if (response?.access_token) {
      setStoredToken(response.access_token);
      setToken(response.access_token);
    }
    if (response?.user) {
      setUser(response.user);
    }
    return response;
  }, []);

  const logout = useCallback(() => {
    setStoredToken(null);
    setToken(null);
    setUser(null);
  }, []);

  const updatePreferences = useCallback(
    async (partial) => {
      const next = { ...preferences, ...partial };
      setPreferences(next);
      saveLocalPreferences(next);
      if (token) {
        const updated = await api.updateProfile(next);
        if (updated) setUser(updated);
      }
      return next;
    },
    [preferences, token]
  );

  const region = user?.preferred_region || preferences.preferred_region || DEFAULT_REGION;
  const preferredLanguage = user?.preferred_language || preferences.preferred_language || "en";

  const value = useMemo(
    () => ({
      token,
      user,
      loading,
      isAuthenticated: Boolean(user && token),
      region,
      preferredLanguage,
      login,
      register,
      logout,
      updatePreferences,
    }),
    [token, user, loading, region, preferredLanguage, login, register, logout, updatePreferences]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
