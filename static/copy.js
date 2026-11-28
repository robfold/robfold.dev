// Copy-to-clipboard for install commands. The page works without it.
document.addEventListener("click", async (event) => {
  const button = event.target.closest("button.copy");
  if (!button) return;
  const label = button.textContent;
  try {
    await navigator.clipboard.writeText(button.dataset.copy);
    button.textContent = "✓";
  } catch {
    button.textContent = "×";
  }
  setTimeout(() => { button.textContent = label; }, 1500);
});
