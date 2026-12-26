import { useEffect, useId, useState } from "react";
import { Link, Route, Routes, useLocation } from "react-router-dom";
import Navbar from "./components/Navbar.jsx";
import Sidebar from "./components/Sidebar.jsx";
import Footer from "./components/Footer.jsx";
import EmptyState from "./components/EmptyState.jsx";
import Home from "./pages/Home.jsx";
import Search from "./pages/Search.jsx";
import MovieDetails from "./pages/MovieDetails.jsx";
import Languages from "./pages/Languages.jsx";
import Genres from "./pages/Genres.jsx";
import Watchlist from "./pages/Watchlist.jsx";
import Downloads from "./pages/Downloads.jsx";
import Profile from "./pages/Profile.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);
  return null;
}

function NotFound() {
  return (
    <EmptyState
      title="Page not found"
      description="The page you tried to open does not exist in CineFinder."
      action={
        <Link to="/" className="btn btn-primary btn-sm">
          Return Home
        </Link>
      }
    />
  );
}

export default function App() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerId = useId();

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <ScrollToTop />

      <Sidebar
        drawerId={drawerId}
        isOpen={drawerOpen}
        onOpenChange={setDrawerOpen}
      />

      <div className="app-main-column">
        <Navbar
          drawerId={drawerId}
          drawerOpen={drawerOpen}
          onOpenDrawer={() => setDrawerOpen(true)}
        />

        <main id="main-content" className="app-content">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/search" element={<Search />} />
            <Route path="/movie/:movieId" element={<MovieDetails />} />
            <Route path="/languages" element={<Languages />} />
            <Route path="/genres" element={<Genres />} />
            <Route path="/watchlist" element={<Watchlist />} />
            <Route path="/downloads" element={<Downloads />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </main>

        <Footer />
      </div>
    </div>
  );
}
