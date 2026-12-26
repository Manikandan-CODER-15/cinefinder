import { useEffect, useRef } from "react";
import { NavLink, Link } from "react-router-dom";
import {
  Bookmark,
  Download,
  Film,
  Globe,
  Home,
  LayoutGrid,
  Search,
  ShieldCheck,
  User,
  X,
} from "lucide-react";

const PRIMARY_NAV = [
  { to: "/", label: "Home", icon: Home, end: true },
  { to: "/search", label: "Search", icon: Search },
  { to: "/languages", label: "Languages", icon: Globe },
  { to: "/genres", label: "Genres", icon: LayoutGrid },
];

const LIBRARY_NAV = [
  { to: "/watchlist", label: "Watchlist", icon: Bookmark },
  { to: "/downloads", label: "Downloads", icon: Download },
  { to: "/profile", label: "Profile", icon: User },
];

function SidebarContent({ onNavigate }) {
  return (
    <>
      <div className="sidebar-brand-row">
        <Link to="/" className="brand-link" onClick={onNavigate}>
          <span className="brand-mark" aria-hidden="true">
            <Film size={20} />
          </span>
          <span className="brand-text">CineFinder</span>
        </Link>
      </div>

      <nav aria-label="Primary navigation" className="sidebar-nav">
        <p className="sidebar-section-label">Discover</p>
        <ul className="sidebar-list">
          {PRIMARY_NAV.map(({ to, label, icon: Icon, end }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) => `sidebar-link ${isActive ? "is-active" : ""}`}
                onClick={onNavigate}
              >
                <Icon size={18} aria-hidden="true" />
                <span>{label}</span>
              </NavLink>
            </li>
          ))}
        </ul>

        <p className="sidebar-section-label">My Library</p>
        <ul className="sidebar-list">
          {LIBRARY_NAV.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <NavLink
                to={to}
                className={({ isActive }) => `sidebar-link ${isActive ? "is-active" : ""}`}
                onClick={onNavigate}
              >
                <Icon size={18} aria-hidden="true" />
                <span>{label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <div className="sidebar-legal-card">
        <ShieldCheck size={16} aria-hidden="true" />
        <p>Official streaming links only. Powered by TMDB API metadata.</p>
      </div>
    </>
  );
}

/**
 * Renders a sticky desktop sidebar plus an accessible modal <dialog> swipe drawer
 * for mobile and tablet viewports.
 */
export default function Sidebar({ drawerId, isOpen, onOpenChange }) {
  const dialogRef = useRef(null);
  const scrollerRef = useRef(null);
  const sheetRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    const scroller = scrollerRef.current;
    const sheet = sheetRef.current;
    if (!dialog || !scroller || !sheet) return;

    const visibleThreshold = 1 / Math.max(window.innerWidth, 1);

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries.at(-1);
        if (!entry) return;
        if (entry.intersectionRatio < visibleThreshold && dialog.open) {
          dialog.close();
          onOpenChange(false);
        }
      },
      { root: dialog, threshold: [visibleThreshold, 1] }
    );
    observer.observe(sheet);

    const supportsScrollTimeline =
      typeof CSS !== "undefined" &&
      typeof CSS.supports === "function" &&
      CSS.supports("animation-timeline: scroll()");

    const onScroll = () => {
      const sheetWidth = sheet.offsetWidth || 1;
      const ratio = Math.max(0, Math.min(1, 1 - scroller.scrollLeft / sheetWidth));
      dialog.style.setProperty("--drawer-backdrop", String(ratio));
    };

    if (!supportsScrollTimeline) {
      scroller.addEventListener("scroll", onScroll, { passive: true });
    }

    return () => {
      observer.disconnect();
      if (!supportsScrollTimeline) {
        scroller.removeEventListener("scroll", onScroll);
      }
    };
  }, [onOpenChange]);

  useEffect(() => {
    const dialog = dialogRef.current;
    const scroller = scrollerRef.current;
    if (!dialog || !scroller) return;

    let cancelled = false;

    async function syncDrawer() {
      if (isOpen && !dialog.open) {
        dialog.showModal();
        const supportsInitialTarget =
          typeof CSS !== "undefined" &&
          typeof CSS.supports === "function" &&
          CSS.supports("scroll-initial-target", "nearest");

        if (!supportsInitialTarget) {
          scroller.scrollTo({ left: scroller.offsetWidth, behavior: "instant" });
          await new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve))
          );
        }
        if (!cancelled) {
          scroller.scrollTo({ left: 0, behavior: "auto" });
        }
      } else if (!isOpen && dialog.open) {
        scroller.scrollTo({ left: scroller.offsetWidth, behavior: "auto" });
      }
    }

    syncDrawer();
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  function requestClose() {
    const scroller = scrollerRef.current;
    if (scroller && dialogRef.current?.open) {
      scroller.scrollTo({ left: scroller.offsetWidth, behavior: "auto" });
    } else {
      onOpenChange(false);
    }
  }

  return (
    <>
      <aside className="desktop-sidebar" aria-label="CineFinder navigation rail">
        <SidebarContent />
      </aside>

      <dialog
        id={drawerId}
        ref={dialogRef}
        className="mobile-drawer"
        aria-label="Navigation drawer"
        onClick={(e) => {
          if (sheetRef.current && !sheetRef.current.contains(e.target)) {
            requestClose();
          }
        }}
        onCancel={(e) => {
          if (e.cancelable) {
            e.preventDefault();
            requestClose();
          } else {
            onOpenChange(false);
          }
        }}
      >
        <div ref={scrollerRef} className="mobile-drawer-scroller">
          <div ref={sheetRef} className="mobile-drawer-sheet">
            <button
              type="button"
              className="drawer-close-btn icon-button"
              aria-label="Close navigation menu"
              autoFocus
              onClick={requestClose}
            >
              <X size={20} aria-hidden="true" />
            </button>
            <SidebarContent onNavigate={requestClose} />
          </div>
        </div>
      </dialog>
    </>
  );
}
