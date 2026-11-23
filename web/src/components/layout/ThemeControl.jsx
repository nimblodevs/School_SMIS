import { Check, Monitor, Moon, Sun } from "lucide-react";
import { useRef } from "react";
import { useTheme } from "../../lib/themeContext.js";

const themeOptions = [
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
  { value: "system", label: "System", Icon: Monitor },
];

export function ThemeControl() {
  const menuRef = useRef(null);
  const { theme, setTheme, resolvedTheme } = useTheme();
  const CurrentIcon =
    theme === "system" ? Monitor : resolvedTheme === "dark" ? Moon : Sun;

  return (
    <details
      ref={menuRef}
      className="group relative z-50 shrink-0"
    >
      <summary className="grid size-10 cursor-pointer list-none place-items-center rounded-xl border border-line bg-surface text-deep transition hover:border-forest/40 hover:text-forest focus-visible:ring-4 focus-visible:ring-mint focus-visible:outline-none [&::-webkit-details-marker]:hidden">
        <CurrentIcon aria-hidden="true" className="size-5" />
        <span className="sr-only">Choose appearance theme</span>
      </summary>
      <div
        role="group"
        aria-label="Appearance theme"
        className="absolute right-0 top-full mt-2 w-[min(11rem,calc(100vw-1.5rem))] rounded-2xl border border-line bg-surface p-2 text-deep shadow-xl"
      >
        <p className="px-3 py-2 text-xs font-semibold text-muted">Appearance</p>
        {themeOptions.map(({ value, label, Icon }) => (
          <button
            key={value}
            type="button"
            aria-pressed={theme === value}
            onClick={() => {
              setTheme(value);
              if (menuRef.current) menuRef.current.open = false;
            }}
            className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium transition hover:bg-mint/50 focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none sm:min-h-10"
          >
            <Icon aria-hidden="true" className="size-4 text-forest" />
            <span className="flex-1 text-left">{label}</span>
            {theme === value ? (
              <Check aria-hidden="true" className="size-4 text-forest" />
            ) : null}
          </button>
        ))}
      </div>
    </details>
  );
}
