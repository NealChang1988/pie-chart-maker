const menuButton = document.querySelector(".menu-button");
const overlay = document.querySelector(".menu-overlay");
const closeButton = document.querySelector(".menu-close");

function focusable(root) {
  return [...root.querySelectorAll("a, button")].filter((el) => el.getClientRects().length);
}

function openMenu() {
  if (!overlay || !menuButton) return;
  overlay.hidden = false;
  menuButton.setAttribute("aria-expanded", "true");
  closeButton?.focus();
}

function closeMenu(restoreFocus) {
  if (!overlay || !menuButton) return;
  overlay.hidden = true;
  menuButton.setAttribute("aria-expanded", "false");
  if (restoreFocus) menuButton.focus();
}

if (menuButton && overlay) {
  menuButton.addEventListener("click", () => {
    if (overlay.hidden) openMenu();
    else closeMenu(false);
  });
  closeButton?.addEventListener("click", () => closeMenu(true));
  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) closeMenu(true);
  });
  document.addEventListener("keydown", (event) => {
    if (overlay.hidden) return;
    if (event.key === "Escape") {
      event.preventDefault();
      closeMenu(true);
      return;
    }
    if (event.key !== "Tab") return;
    const items = focusable(overlay);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
}

for (const drop of document.querySelectorAll(".dropdown")) {
  const button = drop.querySelector(".dropdown-button");
  const panel = drop.querySelector(".dropdown-panel");
  if (!button || !panel) continue;

  function closeDrop(restoreFocus) {
    panel.hidden = true;
    button.setAttribute("aria-expanded", "false");
    if (restoreFocus) button.focus();
  }

  function openDrop() {
    for (const other of document.querySelectorAll(".dropdown")) {
      if (other === drop) continue;
      const otherPanel = other.querySelector(".dropdown-panel");
      const otherButton = other.querySelector(".dropdown-button");
      if (otherPanel) otherPanel.hidden = true;
      if (otherButton) otherButton.setAttribute("aria-expanded", "false");
    }
    panel.hidden = false;
    button.setAttribute("aria-expanded", "true");
  }

  button.addEventListener("click", () => {
    if (panel.hidden) openDrop();
    else closeDrop(false);
  });
  button.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      openDrop();
      panel.querySelector("a")?.focus();
    }
  });
  panel.addEventListener("click", (event) => {
    if (event.target.closest("a")) closeDrop(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !panel.hidden) {
      event.preventDefault();
      closeDrop(true);
    }
  });
  document.addEventListener("click", (event) => {
    if (!panel.hidden && !drop.contains(event.target)) closeDrop(false);
  });
}
