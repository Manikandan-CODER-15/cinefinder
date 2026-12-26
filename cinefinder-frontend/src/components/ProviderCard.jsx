import { ExternalLink, Tv } from "lucide-react";
import { getPosterUrl } from "../services/constants.js";

const TYPE_LABELS = {
  flatrate: "Subscription",
  subscription: "Subscription",
  rent: "Rent",
  buy: "Purchase",
  ads: "Free with Ads",
  free: "Free",
};

export default function ProviderCard({ provider }) {
  const logoUrl = getPosterUrl(provider.logo_path, "w92");
  const typeLabel = TYPE_LABELS[provider.type?.toLowerCase()] || provider.type || "Watch";
  const safeHref =
    provider.link && (provider.link.startsWith("https://") || provider.link.startsWith("http://"))
      ? provider.link
      : null;

  return (
    <article className="provider-card">
      <div className="provider-logo-wrap">
        {logoUrl ? (
          <img
            src={logoUrl}
            alt={`${provider.provider_name} logo`}
            className="provider-logo"
            width="48"
            height="48"
            loading="lazy"
          />
        ) : (
          <Tv size={20} aria-hidden="true" />
        )}
      </div>

      <div className="provider-info">
        <h3 className="provider-name">{provider.provider_name}</h3>
        <span className="provider-badge">{typeLabel}</span>
      </div>

      {safeHref ? (
        <a
          href={safeHref}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-secondary btn-sm provider-link"
        >
          <span>Open</span>
          <ExternalLink size={14} aria-hidden="true" />
        </a>
      ) : (
        <span className="provider-unavailable">Link pending</span>
      )}
    </article>
  );
}
