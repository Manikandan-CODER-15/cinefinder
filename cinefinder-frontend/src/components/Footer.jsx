import { Link } from "react-router-dom";
import { Film, ShieldCheck } from "lucide-react";

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-grid">
        <div className="footer-brand-col">
          <Link to="/" className="brand-link">
            <span className="brand-mark" aria-hidden="true">
              <Film size={18} />
            </span>
            <span className="brand-text">CineFinder</span>
          </Link>
          <p className="footer-copy">
            Discover films and find official streaming providers across regions. CineFinder does
            not host media files or bypass DRM.
          </p>
        </div>

        <nav className="footer-links" aria-label="Footer navigation">
          <div>
            <h4>Discover</h4>
            <ul>
              <li><Link to="/">Home</Link></li>
              <li><Link to="/search">Search</Link></li>
              <li><Link to="/languages">Languages</Link></li>
              <li><Link to="/genres">Genres</Link></li>
            </ul>
          </div>
          <div>
            <h4>Account</h4>
            <ul>
              <li><Link to="/watchlist">Watchlist</Link></li>
              <li><Link to="/downloads">Downloads</Link></li>
              <li><Link to="/profile">Profile</Link></li>
              <li><Link to="/login">Sign In</Link></li>
            </ul>
          </div>
        </nav>
      </div>

      <div className="footer-bottom">
        <p className="tmdb-attribution">
          <ShieldCheck size={15} aria-hidden="true" />
          <span>
            This product uses the TMDB API but is not endorsed or certified by TMDB. Regional
            streaming availability data is sourced via official Watch Providers integrations.
          </span>
        </p>
        <p className="footer-stage-note">CineFinder · Movie Discovery & Official Streaming Availability</p>
      </div>
    </footer>
  );
}
