"use strict";

const themeButton = document.getElementById("theme");
function isDark() {
  const mode = document.documentElement.dataset.rfMode;
  if (mode === "dark") return true;
  if (mode === "light") return false;
  return matchMedia("(prefers-color-scheme: dark)").matches;
}
function updateThemeLabel() {
  const dark = isDark();
  const label = document.documentElement.lang === "ko"
    ? (dark ? "밝은 화면으로 전환" : "어두운 화면으로 전환")
    : (dark ? "Switch to light mode" : "Switch to dark mode");
  themeButton.title = label;
  themeButton.setAttribute("aria-label", label);
}
themeButton.onclick = () => {
  const next = isDark() ? "light" : "dark";
  applyTheme(next);
  try { sessionStorage.setItem("robfold-theme", next); } catch { /* Optional preference. */ }
  updateThemeLabel();
  document.dispatchEvent(new Event("robfold-theme"));
};
updateThemeLabel();
themeButton.hidden = false;
window.addEventListener("pageshow", event => {
  if (event.persisted) {
    restoreTheme();
    updateThemeLabel();
    document.dispatchEvent(new Event("robfold-theme"));
  }
});

// SEED's CSS recipes use data attributes to reflect native control states.
function syncSegments(group) {
  const buttons = [...group.querySelectorAll("button")];
  const active = buttons.findIndex(button => button.getAttribute("aria-pressed") === "true");
  group.querySelector(".seed-segmented-control__indicator").hidden = active < 0;
  buttons.forEach((button, index) => button.toggleAttribute("data-checked", index === active));
}
function setBadgeTone(output, value, count) {
  const tone = !value.trim() ? "neutral" : count ? "critical" : "positive";
  output.className = `seed-badge__root seed-badge__root--size_large seed-badge__root--tone_${tone}-variant_weak`;
}
for (const field of document.querySelectorAll(".seed-text-input__value")) {
  field.addEventListener("focus", () => field.parentElement.toggleAttribute("data-focus", true));
  field.addEventListener("blur", () => field.parentElement.toggleAttribute("data-focus", false));
}

const nav = document.getElementById("nav");
const burger = document.getElementById("burger");

function menu(open) {
  burger.setAttribute("aria-expanded", String(open));
  nav.classList.toggle("open", open);
  if (open) nav.querySelector("a").focus({ preventScroll: true });
}
burger.onclick = () => menu(!nav.classList.contains("open"));
document.addEventListener("focusin", event => {
  if (!nav.contains(event.target) && !burger.contains(event.target)) menu(false);
});
document.addEventListener("click", event => {
  if (!burger.contains(event.target)) menu(false);
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && nav.classList.contains("open")) {
    menu(false);
    burger.focus();
  }
});

for (const group of document.querySelectorAll(".example")) {
  const buttons = group.querySelectorAll(".sample");
  const samples = group.querySelectorAll(".samplebody");
  buttons.forEach((button, index) => {
    button.onclick = () => {
      buttons.forEach((item, i) => item.setAttribute("aria-pressed", String(i === index)));
      samples.forEach((item, i) => item.hidden = i !== index);
    };
  });
}

const tools = document.querySelectorAll("button[data-tool]");
for (const button of tools) {
  button.onclick = () => {
    for (const item of tools) {
      item.setAttribute("aria-pressed", String(item === button));
      document.getElementById(item.dataset.tool).hidden = item !== button;
    }
    syncSegments(button.parentElement);
  };
}

for (const button of document.querySelectorAll("button.copy")) {
  const label = button.querySelector("span");
  const initial = label.textContent;
  const ko = document.documentElement.lang === "ko";
  let timer;
  button.onclick = async () => {
    const code = button.previousElementSibling;
    try {
      await navigator.clipboard.writeText(code.textContent);
      label.textContent = ko ? "복사됨" : "Copied";
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      label.textContent = ko ? "선택됨" : "Selected";
    }
    clearTimeout(timer);
    timer = setTimeout(() => { label.textContent = initial; }, 2000);
  };
}
