import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Download, RefreshCw, ShieldCheck, Trash2 } from "lucide-react";
import EmptyState from "../components/EmptyState.jsx";
import { api } from "../services/api.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";

export default function Downloads() {
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const [downloads, setDownloads] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const loadDownloads = useCallback(async (signal) => {
    if (!isAuthenticated) return;
    setLoading(true);
    setError("");
    try {
      const data = await api.getDownloads(signal);
      setDownloads(Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : []);
    } catch (err) {
      if (err.name === "AbortError") return;
      setError(err.message || "Could not load authorized downloads.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    const controller = new AbortController();
    loadDownloads(controller.signal);
    return () => controller.abort();
  }, [loadDownloads]);

  async function handleDelete(downloadId) {
    try {
      await api.deleteDownload(downloadId);
      setDownloads((prev) => prev.filter((item) => item.id !== downloadId));
      showToast("Download record removed.", { type: "info" });
    } catch (err) {
      showToast(err.message || "Could not delete download record.", { type: "error" });
    }
  }

  return (
    <div className="page-stack">
      <header className="page-header">
        <div className="section-header">
          <div>
            <h1>
              <Download size={28} className="page-header-icon" aria-hidden="true" />
              Authorized Downloads
            </h1>
            <p className="page-subtitle">
              Manage only explicitly licensed, provider-authorized downloadable assets.
            </p>
          </div>
          {isAuthenticated && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => loadDownloads()}
              disabled={loading}
            >
              <RefreshCw size={15} className={loading ? "spin" : ""} aria-hidden="true" />
              <span>Refresh</span>
            </button>
          )}
        </div>
      </header>

      <div className="info-banner" role="note">
        <ShieldCheck size={20} aria-hidden="true" />
        <div>
          <strong>Streaming links are not downloadable files.</strong>
          <p>
            CineFinder never scrapes streaming sites, bypasses DRM, or invents download links.
            When a movie is only available to stream, watch it directly through the provider’s
            official app or website listed under <em>Where to Watch</em>.
          </p>
        </div>
      </div>

      {!isAuthenticated ? (
        <EmptyState
          icon={Download}
          title="Sign in to view authorized downloads"
          description="No unauthorized download integrations are enabled. Sign in to track any explicitly licensed assets linked to your account."
          action={
            <Link to="/login" className="btn btn-primary btn-sm">
              Sign In
            </Link>
          }
        />
      ) : loading ? (
        <p className="muted-copy">Loading download records…</p>
      ) : error ? (
        <EmptyState
          tone="warning"
          title="Unable to load downloads"
          description={error}
          actionLabel="Retry"
          onAction={() => loadDownloads()}
        />
      ) : !downloads.length ? (
        <EmptyState
          icon={Download}
          title="No authorized downloads yet"
          description="Currently no official provider download integration is active. Providers offer viewing and offline downloads exclusively inside their own official apps."
          action={
            <Link to="/search" className="btn btn-secondary btn-sm">
              Find Where to Watch
            </Link>
          }
        />
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Movie</th>
                <th>Authorized Asset</th>
                <th>File Size</th>
                <th>Status</th>
                <th>Progress</th>
                <th>Date</th>
                <th><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {downloads.map((item) => (
                <tr key={item.id}>
                  <td>{item.movie_title}</td>
                  <td><code>{item.authorized_asset_reference}</code></td>
                  <td>{item.file_size || "—"}</td>
                  <td>
                    <span className="status-chip">{item.status}</span>
                  </td>
                  <td>
                    <div className="progress-cell">
                      <progress max="100" value={item.progress || 0} />
                      <span>{item.progress || 0}%</span>
                    </div>
                  </td>
                  <td>{item.created_at ? new Date(item.created_at).toLocaleDateString() : "—"}</td>
                  <td>
                    <button
                      type="button"
                      className="icon-button"
                      aria-label={`Delete download record for ${item.movie_title}`}
                      onClick={() => handleDelete(item.id)}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
