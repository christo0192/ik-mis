"use client";

import * as React from "react";

import { cn } from "@/lib/format";
import { THEME_STORAGE_KEY } from "@/lib/theme";

type Theme = "light" | "dark";

const THEME_EVENT = "mis-theme-change";

function readTheme(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener(THEME_EVENT, onChange);
  // Another tab changed the theme: follow it.
  const onStorage = (event: StorageEvent) => {
    if (event.key !== THEME_STORAGE_KEY) return;
    document.documentElement.dataset.theme = event.newValue === "dark" ? "dark" : "light";
    onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(THEME_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

function applyTheme(next: Theme) {
  document.documentElement.dataset.theme = next;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch {
    // Storage can be blocked (private mode); the theme still applies for this visit.
  }
  window.dispatchEvent(new Event(THEME_EVENT));
}

const OPTIONS: Array<{ value: Theme; label: string }> = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

/**
 * Light / dark switch. The theme lives on <html data-theme>, so this component
 * only reads and writes that attribute; every colour follows through the CSS
 * tokens in globals.css. The server renders "light" and the stored choice is
 * applied by the inline script in the layout before paint; this control picks
 * it up at hydration without a mismatch warning.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const theme = React.useSyncExternalStore<Theme>(subscribe, readTheme, () => "light");

  return (
    <div
      role="group"
      aria-label="Colour theme"
      className={cn("inline-flex rounded-lg border border-border bg-surface p-0.5", className)}
    >
      {OPTIONS.map((option) => {
        const active = theme === option.value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => applyTheme(option.value)}
            className={cn(
              "h-7 rounded-md px-3 text-[13px] transition-colors duration-150",
              // Same filled look as the selected filter chip: the choice reads without relying on a faint tint.
              active
                ? "bg-foreground font-medium text-on-ink"
                : "text-secondary hover:text-foreground",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
