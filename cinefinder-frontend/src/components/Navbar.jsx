import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Download, Film, Globe, Menu, User } from "lucide-react";
import SearchBar from "./SearchBar.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useInstallPrompt } from "../hooks/useInstallPrompt.js";
import { getRegionName } from "../services/constants.js";

export default function Navbar({ onOpenDrawer, drawerOpen, drawerId }) {
  const navigate = useNavigate();
  const { user, isAuthenticated, region } = useAuth();
  const { canInstall, promptInstall } = useInstallPrompt();
  const [query, setQuery] = useState("");

  function handleSearchSubmit(value) {
    const trimmed = value.trim();
    if (!trimmed) {
      navigate("/search");
      return;
    }
    navigate(`/search?q=${encodeURIComponent(trimmed)}`);
  }

  return (
    <header className="top-navbar">
      <div className="top-navbar-inner">
        <div className="navbar-left">
          <button
            type="button"
            className="icon-button mobile-menu-trigger"
            aria-label="Open navigation menu"
            aria-controls={drawerId}
            aria-expanded={drawerOpen}
            onClick={onOpenDrawer}
          >
            <Menu size={20} aria-hidden="true" />
          </button>

          <Link to="/" className="brand-link mobile-brand">
            <span className="brand-mark" aria-hidden="true">
              <Film size={18} />
            </span>
            <span className="brand-text">CineFinder</span>
          </Link>
        </div>

        <div className="navbar-search-wrap">
          <SearchBar
            value={query}
            onChange={setQuery}
            onSubmit={handleSearchSubmit}
            placeholder="Search movies, titles..."
            compact
          />
        </div>

        <div className="navbar-actions">
          {canInstall && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={promptInstall}
              aria-label="Install CineFinder app"
            >
              <Download size={14} aria-hidden="true" />
              <span className="account-label">Install</span>
            </button>
          )}

          <Link
            to="/profile"
            className="region-chip"
            title={`Streaming availability region: ${getRegionName(region)}`}
            aria-label={`Region ${getRegionName(region)}, change in profile`}
          >
            <Globe size={14} aria-hidden="true" />
            <span>{region}</span>
          </Link>

          {isAuthenticated ? (
            <Link to="/profile" className="account-button">
              <span className="avatar-badge" aria-hidden="true">
                {(user?.username || "U").slice(0, 1).toUpperCase()}
              </span>
              <span className="account-label">{user?.username || "Profile"}</span>
            </Link>
          ) : (
            <Link to="/login" className="btn btn-primary btn-sm">
              <User size={15} aria-hidden="true" />
              <span>Sign In</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
