export function LoadingState({
  label = "Loading…",
  fullScreen = false,
  className = "",
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center gap-3 text-sm font-medium text-muted ${
        fullScreen ? "min-h-svh" : "min-h-40 py-10"
      } ${className}`}
    >
      <span
        aria-hidden="true"
        className="size-10 animate-spin rounded-full border-4 border-mint border-t-forest motion-reduce:animate-none"
      />
      <span>{label}</span>
    </div>
  );
}
