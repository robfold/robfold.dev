"use strict";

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
