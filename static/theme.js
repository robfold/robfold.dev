"use strict";

// Apply the tab's color mode before first paint. Never store checker input.
function resolvedMode(mode) {
  if (mode === "light" || mode === "dark") return mode;
  return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}
function applyTheme(mode) {
  const rf = mode === "light" || mode === "light-only" ? "light"
    : mode === "dark" || mode === "dark-only" ? "dark"
    : "system";
  const root = document.documentElement;
  root.dataset.rfMode = rf;
  root.dataset.seedColorMode = rf === "light" ? "light-only" : rf === "dark" ? "dark-only" : "system";
  const dark = resolvedMode(rf) === "dark";
  for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
    meta.content = dark ? "#161614" : "#fdfdfc";
  }
}
function restoreTheme() {
  try {
    const stored = sessionStorage.getItem("robfold-theme");
    applyTheme(stored === "light" || stored === "light-only" || stored === "dark" || stored === "dark-only" ? stored : "system");
  } catch { /* Storage can be blocked. The in-page switch still works. */ }
}
restoreTheme();
