const toggle = document.querySelector(".nav-toggle");
const nav = document.querySelector(".site-nav");

if (toggle && nav) {
  const setOpen = (open) => {
    nav.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
  };

  toggle.addEventListener("click", () => {
    setOpen(!nav.classList.contains("is-open"));
  });

  nav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      window.setTimeout(() => setOpen(false), 0);
    });
  });

  document.addEventListener("click", (event) => {
    if (!nav.classList.contains("is-open")) {
      return;
    }
    if (nav.contains(event.target) || toggle.contains(event.target)) {
      return;
    }
    setOpen(false);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      setOpen(false);
    }
  });
}

const planetSystem = document.querySelector(".planet-system");
const universeModal = document.querySelector(".universe-modal");
const modalPanel = document.querySelector(".universe-modal__panel");
const modalContent = document.querySelector(".universe-modal__content");
const modalClose = document.querySelector(".universe-modal__close");

if (planetSystem && universeModal && modalPanel && modalContent && modalClose) {
  let activeSelection = null;

  const isInsidePanel = (x, y) => {
    const bounds = modalPanel.getBoundingClientRect();
    return x >= bounds.left && x <= bounds.right && y >= bounds.top && y <= bounds.bottom;
  };

  const selectionAtPoint = (x, y) => [...planetSystem.querySelectorAll("[data-modal]")].find((selection) => {
    const bounds = selection.getBoundingClientRect();
    return x >= bounds.left && x <= bounds.right && y >= bounds.top && y <= bounds.bottom;
  });

  const placeModal = (selection) => {
    const viewportWidth = document.documentElement.clientWidth;
    const viewportHeight = document.documentElement.clientHeight;
    const panelBounds = modalPanel.getBoundingClientRect();
    const anchorBounds = selection.getBoundingClientRect();
    const edge = 16;
    const gap = 16;
    const minLeft = Math.min(edge, Math.max(0, (viewportWidth - panelBounds.width) / 2));
    const maxLeft = Math.max(minLeft, viewportWidth - panelBounds.width - minLeft);
    const minTop = Math.min(edge, Math.max(0, (viewportHeight - panelBounds.height) / 2));
    const maxTop = Math.max(minTop, viewportHeight - panelBounds.height - minTop);
    const horizontalPositions = [
      anchorBounds.right + gap,
      anchorBounds.left - panelBounds.width - gap,
      (anchorBounds.left + anchorBounds.right - panelBounds.width) / 2,
      anchorBounds.left,
      anchorBounds.right - panelBounds.width,
      minLeft,
      maxLeft,
    ];
    const verticalPositions = [
      anchorBounds.top - panelBounds.height - gap,
      anchorBounds.bottom + gap,
      (anchorBounds.top + anchorBounds.bottom - panelBounds.height) / 2,
      anchorBounds.top,
      anchorBounds.bottom - panelBounds.height,
      minTop,
      maxTop,
    ];
    const selections = [...planetSystem.querySelectorAll("[data-modal]")];
    let bestPosition = null;
    let bestScore = Number.POSITIVE_INFINITY;

    horizontalPositions.forEach((left) => {
      verticalPositions.forEach((top) => {
        const candidate = {
          left: Math.min(maxLeft, Math.max(minLeft, left)),
          top: Math.min(maxTop, Math.max(minTop, top)),
          right: 0,
          bottom: 0,
        };
        candidate.right = candidate.left + panelBounds.width;
        candidate.bottom = candidate.top + panelBounds.height;
        let score = 0;

        selections.forEach((otherSelection) => {
          const bounds = otherSelection.getBoundingClientRect();
          const overlapWidth = Math.max(
            0,
            Math.min(candidate.right, bounds.right + 10) - Math.max(candidate.left, bounds.left - 10),
          );
          const overlapHeight = Math.max(
            0,
            Math.min(candidate.bottom, bounds.bottom + 10) - Math.max(candidate.top, bounds.top - 10),
          );
          const overlapArea = overlapWidth * overlapHeight;
          if (overlapArea > 0) {
            score += otherSelection === selection
              ? 1000000 + overlapArea * 100
              : 10000 + overlapArea;
          }
        });

        const distanceX = Math.max(0, anchorBounds.left - candidate.right, candidate.left - anchorBounds.right);
        const distanceY = Math.max(0, anchorBounds.top - candidate.bottom, candidate.top - anchorBounds.bottom);
        score += Math.hypot(distanceX, distanceY) * 0.25;

        if (score < bestScore) {
          bestScore = score;
          bestPosition = candidate;
        }
      });
    });

    if (bestPosition) {
      modalPanel.style.left = `${bestPosition.left}px`;
      modalPanel.style.top = `${bestPosition.top}px`;
    }
  };

  const closeModal = () => {
    if (!universeModal.open) {
      return;
    }

    universeModal.close();
    if (activeSelection && activeSelection.isConnected) {
      activeSelection.focus({ preventScroll: true });
    }
    activeSelection = null;
  };

  const openModal = (selection) => {
    const template = document.getElementById(`${selection.dataset.modal}-modal-content`);
    if (!(template instanceof HTMLTemplateElement)) {
      console.error(`Missing modal content for "${selection.dataset.modal}".`);
      return;
    }

    modalContent.replaceChildren(template.content.cloneNode(true));
    if (!universeModal.open) {
      universeModal.show();
    }
    activeSelection = selection;
    modalPanel.scrollTop = 0;
    placeModal(selection);
    modalClose.focus({ preventScroll: true });
  };

  planetSystem.addEventListener("click", (event) => {
    if (!(event.target instanceof Element)) {
      return;
    }

    const planet = event.target.closest("[data-modal]");
    if (!planet || !planetSystem.contains(planet)) {
      return;
    }

    event.preventDefault();
    openModal(planet);
  });

  modalClose.addEventListener("click", closeModal);

  document.addEventListener("click", (event) => {
    if (!universeModal.open) {
      return;
    }

    if (event.target instanceof Node && modalClose.contains(event.target)) {
      return;
    }

    const clickedSelection = event.target instanceof Element
      ? event.target.closest("[data-modal]")
      : null;
    const selection = clickedSelection && planetSystem.contains(clickedSelection)
      ? clickedSelection
      : selectionAtPoint(event.clientX, event.clientY);
    if (selection) {
      event.preventDefault();
      event.stopPropagation();
      openModal(selection);
      return;
    }

    if (isInsidePanel(event.clientX, event.clientY)) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    closeModal();
  }, true);

  document.addEventListener("wheel", (event) => {
    if (!universeModal.open || !isInsidePanel(event.clientX, event.clientY)) {
      return;
    }

    modalPanel.scrollTop += event.deltaY;
    event.preventDefault();
  }, { capture: true, passive: false });

  let lastTouchY = null;
  document.addEventListener("touchstart", (event) => {
    const touch = event.touches[0];
    lastTouchY = universeModal.open && touch && isInsidePanel(touch.clientX, touch.clientY)
      ? touch.clientY
      : null;
  }, { capture: true, passive: true });

  document.addEventListener("touchmove", (event) => {
    const touch = event.touches[0];
    if (!universeModal.open || lastTouchY === null || !touch) {
      return;
    }

    modalPanel.scrollTop += lastTouchY - touch.clientY;
    lastTouchY = touch.clientY;
    event.preventDefault();
  }, { capture: true, passive: false });

  document.addEventListener("touchend", () => {
    lastTouchY = null;
  }, { capture: true, passive: true });

  document.addEventListener("keydown", (event) => {
    if (!universeModal.open) {
      return;
    }

    if (event.key === "Escape") {
      event.preventDefault();
      closeModal();
      return;
    }

    if (event.key === "PageDown" || event.key === "ArrowDown") {
      modalPanel.scrollTop += modalPanel.clientHeight * 0.75;
      event.preventDefault();
      return;
    }

    if (event.key === "PageUp" || event.key === "ArrowUp") {
      modalPanel.scrollTop -= modalPanel.clientHeight * 0.75;
      event.preventDefault();
      return;
    }

    if (event.key === "Tab") {
      const focusTargets = [modalClose, ...planetSystem.querySelectorAll("[data-modal]")];
      const currentIndex = focusTargets.indexOf(document.activeElement);
      const direction = event.shiftKey ? -1 : 1;
      const nextIndex = currentIndex < 0
        ? 0
        : (currentIndex + direction + focusTargets.length) % focusTargets.length;
      event.preventDefault();
      focusTargets[nextIndex].focus({ preventScroll: true });
    }
  });

  universeModal.addEventListener("cancel", (event) => {
    event.preventDefault();
    closeModal();
  });

  const repositionOpenModal = () => {
    if (universeModal.open && activeSelection) {
      placeModal(activeSelection);
    }
  };

  window.addEventListener("resize", repositionOpenModal, { passive: true });
  window.addEventListener("scroll", repositionOpenModal, { passive: true });
}
