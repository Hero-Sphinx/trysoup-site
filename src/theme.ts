// Light/dark theme. Follows the system setting until the visitor picks one with the switch.
// The choice is a convenience only, so storage failures (private mode) are ignored.

import { h, icon } from "./dom";

const KEY = "theme";
type Theme = "light" | "dark";
const darkQuery = matchMedia("(prefers-color-scheme: dark)");

function stored(): Theme | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === "light" || v === "dark" ? v : null;
  } catch {
    return null;
  }
}

const current = (): Theme =>
  (document.documentElement.dataset.theme as Theme | undefined) ?? (darkQuery.matches ? "dark" : "light");

/** Updates every theme button on the page to match the current theme. */
function paintAll(): void {
  const dark = current() === "dark";
  for (const b of document.querySelectorAll<HTMLButtonElement>(".theme-toggle")) {
    b.replaceChildren(icon(dark ? "sun" : "moon"));
    b.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
    b.title = dark ? "Light theme" : "Dark theme";
  }
}

export function initTheme(): void {
  const t = stored();
  if (t) document.documentElement.dataset.theme = t;
  darkQuery.addEventListener("change", paintAll);
  document.addEventListener("click", (e) => {
    if (!(e.target as Element).closest(".theme-toggle")) return;
    const next: Theme = current() === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem(KEY, next);
    } catch {
      /* ignore */
    }
    paintAll();
  });
}

export function themeToggle(): HTMLButtonElement {
  const b = h("button", { type: "button", class: "theme-toggle" });
  queueMicrotask(paintAll); // paint once the button is in the page
  return b;
}
