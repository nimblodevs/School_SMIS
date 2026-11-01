import { RefreshCw } from "lucide-react";

/**
 * Neutral placeholder shown where data would render after a load fails.
 * The failure itself is announced only through a toast notification.
 */
export function RetryState({
  label = "This information is not available right now",
  hint = "The reason is shown in the notification at the top of the screen.",
  onRetry,
  className = "",
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center gap-2 px-5 py-12 text-center ${className}`}
    >
      <p className="text-sm font-semibold text-deep">{label}</p>
      {hint ? <p className="max-w-md text-xs text-muted">{hint}</p> : null}
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="mt-2 inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-xs font-semibold text-forest transition hover:bg-mint/30"
        >
          <RefreshCw aria-hidden="true" className="size-3.5" />
          Try again
        </button>
      ) : null}
    </div>
  );
}
