export const themes = ["NoFace", "4-Lah", "Selene", "Aurora", "Ember"] as const;
export type Theme = (typeof themes)[number];
export function setTheme(
  theme: Theme,
  dark: boolean,
  root = document.documentElement,
) {
  root.dataset.theme = theme;
  root.dataset.mode = dark ? "dark" : "light";
}
export const swatches = [
  "accent",
  "soft",
  "ink",
  "muted",
  "line",
  "surface",
  "canvas",
  "positive",
  "warning",
  "danger",
  "acid",
  "print-hot",
  "print-teal",
  "print-stock",
  "carbon",
] as const;
