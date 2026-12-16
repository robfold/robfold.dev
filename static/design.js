"use strict";

function refreshTokens() {
  const root = getComputedStyle(document.documentElement);
  for (const el of document.querySelectorAll("[data-swatch]")) {
    const value = root.getPropertyValue("--seed-color-" + el.dataset.swatch).trim();
    el.textContent = value.toUpperCase().replace(/^#([A-F0-9])([A-F0-9])([A-F0-9])$/, "#$1$1$2$2$3$3");
  }
  for (const el of document.querySelectorAll("[data-type]")) {
    const style = getComputedStyle(el.closest(".type-row").querySelector("p"));
    el.textContent = parseFloat(style.fontSize) + " / " + parseFloat(style.lineHeight);
  }
}
document.addEventListener("robfold-theme", refreshTokens);
refreshTokens();

const demo = document.getElementById("demo-text");
const choices = document.getElementById("demo-switch");
const presets = [demo.defaultValue, "설정이 바뀌었습니다."];
const buttons = choices.querySelectorAll("button");
const result = document.getElementById("demo-result");
const note = document.getElementById("demo-note");
const en = document.documentElement.lang === "en";
function review() {
  const value = demo.value;
  const hits = check(value, "대화");
  const count = hits.length;
  buttons.forEach((button, i) => button.setAttribute("aria-pressed", String(value === presets[i])));
  syncSegments(choices);
  setBadgeTone(result, value, count);
  if (!value.trim()) {
    result.textContent = en ? "Empty" : "입력 대기";
    note.textContent = en ? "Enter a Korean sentence." : "한국어 문장을 입력하세요.";
    return;
  }
  result.textContent = en ? count + (count === 1 ? " flag" : " flags") : `경고 ${count}건`;
  if (count) {
    const first = hits[0];
    note.textContent = names[first.rule][en ? 1 : 0] + " · " + (en ? first.en : first.ko);
  } else {
    note.textContent = en ? "No flags in these checks. Compare the meaning and facts with your source."
      : "검사한 규칙에서 경고가 없습니다. 뜻과 사실은 원문과 대조하세요.";
  }
}
buttons.forEach((button, i) => button.addEventListener("click", () => {
  demo.value = presets[i];
  review();
}));
demo.addEventListener("input", review);
window.addEventListener("pageshow", review);
review();
