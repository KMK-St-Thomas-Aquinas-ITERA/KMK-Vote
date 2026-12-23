"use client";

import { useEffect } from "react";
import { Moon, Sun } from "lucide-react";

const STORAGE_KEY = "color-scheme";

function getSystemScheme(): "light" | "dark" {
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function getStoredScheme(): "light" | "dark" | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value === "light" || value === "dark" ? value : null;
  } catch {
    return null;
  }
}

function applyScheme(scheme: "light" | "dark" | null) {
  if (scheme === "light" || scheme === "dark") {
    document.documentElement.dataset.theme = scheme;
  } else {
    delete document.documentElement.dataset.theme;
  }
}

export function ThemeToggle() {
  useEffect(() => {
    applyScheme(getStoredScheme());

    function handleStorage(event: StorageEvent) {
      if (event.key !== STORAGE_KEY) return;
      const next =
        event.newValue === "light" || event.newValue === "dark"
          ? event.newValue
          : null;
      applyScheme(next);
    }

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  function toggleTheme() {
    const system = getSystemScheme();
    const current = getStoredScheme() ?? system;
    const target: "light" | "dark" = current === "dark" ? "light" : "dark";
    const nextStored = target === system ? null : target;

    try {
      if (nextStored === null) {
        window.localStorage.removeItem(STORAGE_KEY);
      } else {
        window.localStorage.setItem(STORAGE_KEY, nextStored);
      }
    } catch {
      // Storage blocked; still apply theme for the active tab.
    }

    applyScheme(nextStored);
  }

  return (
    <button
      type="button"
      className="theme-toggle"
      onClick={toggleTheme}
      title="Ganti mode terang / gelap"
    >
      <span className="theme-icon-dark">
        <Moon size={16} aria-hidden="true" />
        <span className="sr-only">Beralih ke mode gelap</span>
      </span>
      <span className="theme-icon-light">
        <Sun size={16} aria-hidden="true" />
        <span className="sr-only">Beralih ke mode terang</span>
      </span>
    </button>
  );
}
