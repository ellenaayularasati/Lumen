export type Theme = "light" | "dark";

export const THEME_KEY = "lumen-theme";

/** Runs before the page paints, so a dark-mode user never sees a flash of white. */
export const THEME_SCRIPT = `try{if(localStorage.getItem("${THEME_KEY}")==="dark")document.documentElement.dataset.theme="dark"}catch(e){}`;

export function currentTheme(): Theme {
  return typeof document !== "undefined" && document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

/** Applies the theme and remembers it on this device (only the word "light" or "dark" is stored). */
export function setTheme(theme: Theme) {
  if (theme === "dark") document.documentElement.dataset.theme = "dark";
  else delete document.documentElement.dataset.theme;
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Storage may be blocked; the choice still applies for this visit.
  }
}
