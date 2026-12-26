import { AlertTriangle, Clapperboard } from "lucide-react";

export default function EmptyState({
  title,
  description,
  tone = "default",
  actionLabel,
  onAction,
  action,
  icon: CustomIcon,
}) {
  const Icon = CustomIcon || (tone === "warning" ? AlertTriangle : Clapperboard);

  return (
    <div className={`empty-state empty-state-${tone}`} role={tone === "warning" ? "alert" : undefined}>
      <span className="empty-state-icon" aria-hidden="true">
        <Icon size={24} />
      </span>
      <h3 className="empty-state-title">{title}</h3>
      {description && <p className="empty-state-desc">{description}</p>}
      {action ? (
        <div className="empty-state-actions">{action}</div>
      ) : (
        actionLabel &&
        onAction && (
          <div className="empty-state-actions">
            <button type="button" className="btn btn-secondary btn-sm" onClick={onAction}>
              {actionLabel}
            </button>
          </div>
        )
      )}
    </div>
  );
}
