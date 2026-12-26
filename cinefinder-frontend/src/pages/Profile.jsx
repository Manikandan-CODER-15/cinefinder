import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Bookmark, LogOut, Save, User } from "lucide-react";
import EmptyState from "../components/EmptyState.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { useWatchlist } from "../context/WatchlistContext.jsx";
import { LANGUAGES, REGIONS } from "../services/constants.js";

export default function Profile() {
  const navigate = useNavigate();
  const { user, isAuthenticated, region, preferredLanguage, updatePreferences, logout } = useAuth();
  const { count: watchlistCount } = useWatchlist();
  const { showToast } = useToast();

  const [language, setLanguage] = useState(preferredLanguage);
  const [selectedRegion, setSelectedRegion] = useState(region);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setLanguage(preferredLanguage);
    setSelectedRegion(region);
  }, [preferredLanguage, region]);

  async function handleSave(event) {
    event.preventDefault();
    setSaving(true);
    try {
      await updatePreferences({
        preferred_language: language,
        preferred_region: selectedRegion,
      });
      showToast(
        isAuthenticated
          ? "Profile preferences saved to your account."
          : "Preferences saved locally for this browser.",
        { type: "success" }
      );
    } catch (err) {
      showToast(err.message || "Could not save preferences.", { type: "error" });
    } finally {
      setSaving(false);
    }
  }

  function handleLogout() {
    logout();
    showToast("You have been signed out.", { type: "info" });
    navigate("/");
  }

  return (
    <div className="page-stack">
      <header className="page-header">
        <h1>
          <User size={28} className="page-header-icon" aria-hidden="true" />
          Profile & Preferences
        </h1>
        <p className="page-subtitle">
          Choose your default language and streaming region for Watch Providers.
        </p>
      </header>

      <div className="profile-layout">
        <section className="surface-card">
          <h2>Account</h2>
          {isAuthenticated && user ? (
            <div className="form-stack">
              <div className="profile-identity">
                <div className="profile-avatar" aria-hidden="true">
                  {(user.username || "U").slice(0, 1).toUpperCase()}
                </div>
                <div>
                  <strong>{user.username}</strong>
                  <p>{user.email}</p>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm profile-logout"
                  onClick={handleLogout}
                >
                  <LogOut size={15} aria-hidden="true" />
                  <span>Log Out</span>
                </button>
              </div>
              <Link to="/watchlist" className="provider-card" style={{ textDecoration: "none" }}>
                <span className="provider-logo-wrap" aria-hidden="true">
                  <Bookmark size={20} color="#a78bfa" />
                </span>
                <div className="provider-info">
                  <h3 className="provider-name">Saved Watchlist</h3>
                  <span className="provider-badge">
                    {watchlistCount} {watchlistCount === 1 ? "movie" : "movies"} saved
                  </span>
                </div>
              </Link>
            </div>
          ) : (
            <EmptyState
              icon={User}
              title="Browsing as Guest"
              description="Region and language preferences are saved in this browser now. Sign in once Stage 6 authentication is enabled to sync your profile and watchlist."
              action={
                <div className="button-group">
                  <Link to="/login" className="btn btn-primary btn-sm">
                    Sign In
                  </Link>
                  <Link to="/register" className="btn btn-secondary btn-sm">
                    Register
                  </Link>
                </div>
              }
            />
          )}
        </section>

        <section className="surface-card">
          <h2>Discovery Preferences</h2>
          <form className="form-stack" onSubmit={handleSave}>
            <label className="form-field">
              <span>Preferred Language</span>
              <select value={language} onChange={(e) => setLanguage(e.target.value)}>
                {LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.name} ({lang.nativeName})
                  </option>
                ))}
              </select>
            </label>

            <label className="form-field">
              <span>Streaming Region</span>
              <select value={selectedRegion} onChange={(e) => setSelectedRegion(e.target.value)}>
                {REGIONS.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.name} ({item.code})
                  </option>
                ))}
              </select>
            </label>

            <button type="submit" className="btn btn-primary" disabled={saving}>
              <Save size={16} aria-hidden="true" />
              <span>{saving ? "Saving…" : "Save Preferences"}</span>
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
