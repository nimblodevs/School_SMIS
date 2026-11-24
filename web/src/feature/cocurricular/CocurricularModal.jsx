import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";
import { cn } from "../../lib/cn.js";

export function CocurricularModal({
  icon: Icon = null,
  eyebrow = "",
  title,
  subtitle = "",
  onClose,
  children,
  footer = null,
  maxWidth = "max-w-2xl",
}) {
  const titleId = useId();
  const subtitleId = useId();
  const closeButtonRef = useRef(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const previouslyFocused = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current?.();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
      previouslyFocused?.focus?.();
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-[70] grid items-end justify-items-center overflow-y-auto bg-[#091410]/60 p-0 backdrop-blur-[2px] sm:place-items-center sm:p-5"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={subtitle ? subtitleId : undefined}
        className={cn(
          "flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-line bg-surface shadow-[0_24px_64px_-16px_rgba(9,20,16,0.34)] transition-transform duration-150 motion-reduce:transition-none sm:my-auto sm:rounded-2xl",
          maxWidth,
        )}
      >
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-line-soft px-5 py-4 sm:px-6 sm:py-5">
          <div className="flex min-w-0 items-start gap-3.5">
            {Icon ? (
              <span
                aria-hidden="true"
                className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-soft text-forest"
              >
                <Icon className="size-4.5" />
              </span>
            ) : null}
            <div className="min-w-0">
              {eyebrow ? (
                <p className="text-xs font-semibold text-forest">{eyebrow}</p>
              ) : null}
              <h2
                id={titleId}
                className={cn(
                  "break-words text-base font-semibold tracking-tight text-deep sm:text-lg",
                  eyebrow ? "mt-0.5" : "",
                )}
              >
                {title}
              </h2>
              {subtitle ? (
                <p
                  id={subtitleId}
                  className="mt-1 text-xs leading-5 text-muted"
                >
                  {subtitle}
                </p>
              ) : null}
            </div>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-surface text-muted transition-colors hover:border-line-strong hover:bg-soft hover:text-deep focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none sm:size-9"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          {children}
        </div>

        {footer ? (
          <footer className="shrink-0 border-t border-line-soft bg-page/60 px-5 py-3.5 sm:px-6 sm:py-4">
            {footer}
          </footer>
        ) : null}
      </section>
    </div>
  );
}

export function CocurricularModalSection({
  title = "",
  description = "",
  action = null,
  divided = false,
  className = "",
  children,
}) {
  return (
    <section
      className={cn(
        "space-y-3.5",
        divided && "border-t border-line-soft pt-5",
        className,
      )}
    >
      {title || description || action ? (
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="min-w-0">
            {title ? (
              <h3 className="text-xs font-semibold text-deep">{title}</h3>
            ) : null}
            {description ? (
              <p className="mt-0.5 text-xs text-muted">{description}</p>
            ) : null}
          </div>
          {action ? <div className="shrink-0">{action}</div> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function CocurricularModalFooter({ hint = null, children }) {
  return (
    <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 text-xs text-muted">{hint}</div>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
        {children}
      </div>
    </div>
  );
}
