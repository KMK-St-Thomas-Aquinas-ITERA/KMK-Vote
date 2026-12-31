"use client";

import { useEffect } from "react";
import { Moon, Sun } from "lucide-react";

const STORAGE_KEY = "color-scheme";

function getStoredScheme(): "light" | "dark" {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "dark"
      ? "dark"
      : "light";
  } catch {
    return "light";
  }
}

function applyScheme(scheme: "light" | "dark") {
  document.documentElement.dataset.theme = scheme;
}

export function ThemeToggle() {
  useEffect(() => {
    applyScheme(getStoredScheme());

    function handleStorage(event: StorageEvent) {
      if (event.key !== STORAGE_KEY) return;
      applyScheme(event.newValue === "dark" ? "dark" : "light");
    }

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  function toggleTheme() {
    const current: "light" | "dark" =
      document.documentElement.dataset.theme === "dark" ? "dark" : "light";
    const target: "light" | "dark" = current === "dark" ? "light" : "dark";

    try {
      window.localStorage.setItem(STORAGE_KEY, target);
    } catch {
      // Storage blocked; still apply theme for the active tab.
    }

    applyScheme(target);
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
