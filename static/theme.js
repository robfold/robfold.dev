"use strict";

// Apply the tab's color mode before first paint. Never store checker input.
function applyTheme(mode) {
  document.documentElement.dataset.seedColorMode = mode;
  document.querySelector('meta[name="theme-color"]').content = mode === "dark-only" ? "#000000" : "#ffffff";
}
function restoreTheme() {
  try {
    applyTheme(sessionStorage.getItem("robfold-theme") === "light-only" ? "light-only" : "dark-only");
  } catch { /* Storage can be blocked. The in-page switch still works. */ }
}
restoreTheme();
