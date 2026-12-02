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
const meteorMilestonePanel = document.querySelector(".meteor-milestone-panel");
const meteorMilestoneTitle = document.querySelector("#meteor-milestone-title");
const meteorMilestoneDescription = document.querySelector(".meteor-milestone-panel__description");
const meteorMilestoneClose = document.querySelector(".meteor-milestone-panel__close");

if (
  planetSystem &&
  universeModal &&
  modalPanel &&
  modalContent &&
  modalClose &&
  meteorMilestonePanel &&
  meteorMilestoneTitle &&
  meteorMilestoneDescription &&
  meteorMilestoneClose
) {
  let activeInformation = null;

  const isInsideActivePanel = (x, y) => {
    if (!activeInformation) {
      return false;
    }

    const panel = activeInformation.type === "planet" ? modalPanel : meteorMilestonePanel;
    const bounds = panel.getBoundingClientRect();
    return x >= bounds.left && x <= bounds.right && y >= bounds.top && y <= bounds.bottom;
  };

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

  const closeActiveInformation = (restoreFocus = true) => {
    if (!activeInformation) {
      return;
    }

    const previousInformation = activeInformation;
    activeInformation = null;

    if (previousInformation.type === "planet") {
      if (universeModal.open) {
        universeModal.close();
      }
    } else {
      meteorMilestonePanel.hidden = true;
    }

    if (restoreFocus && previousInformation.selection?.isConnected) {
      previousInformation.selection.focus({ preventScroll: true });
    }
  };

  let modalPointerGesture = null;
  let suppressClickAfterDrag = false;

  document.addEventListener("pointerdown", (event) => {
    suppressClickAfterDrag = false;
    if (!activeInformation || !event.isPrimary || event.button !== 0) {
      modalPointerGesture = null;
      return;
    }

    modalPointerGesture = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
    };
  }, true);

  document.addEventListener("pointermove", (event) => {
    if (!modalPointerGesture || event.pointerId !== modalPointerGesture.pointerId) {
      return;
    }

    if (Math.hypot(event.clientX - modalPointerGesture.startX, event.clientY - modalPointerGesture.startY) > 7) {
      modalPointerGesture.moved = true;
    }
  }, true);

  document.addEventListener("pointerup", (event) => {
    if (!modalPointerGesture || event.pointerId !== modalPointerGesture.pointerId) {
      return;
    }

    suppressClickAfterDrag = modalPointerGesture.moved;
    modalPointerGesture = null;
  }, true);

  document.addEventListener("pointercancel", (event) => {
    if (modalPointerGesture && event.pointerId === modalPointerGesture.pointerId) {
      modalPointerGesture = null;
      suppressClickAfterDrag = false;
    }
  }, true);

  const openPlanetInformation = (selection) => {
    const template = document.getElementById(`${selection.dataset.modal}-modal-content`);
    if (!(template instanceof HTMLTemplateElement)) {
      console.error(`Missing modal content for "${selection.dataset.modal}".`);
      return;
    }

    closeActiveInformation(false);
    modalContent.replaceChildren(template.content.cloneNode(true));
    if (!universeModal.open) {
      universeModal.show();
    }
    activeInformation = { type: "planet", selection };
    modalPanel.scrollTop = 0;
    placeModal(selection);
    modalClose.focus({ preventScroll: true });
  };

  const openMilestoneInformation = (milestone) => {
    if (!milestone?.title || !milestone.description) {
      console.error("Timeline milestone information is missing its title or description.");
      return;
    }

    closeActiveInformation(false);
    meteorMilestoneTitle.textContent = milestone.title;
    meteorMilestoneDescription.textContent = milestone.description;
    meteorMilestonePanel.hidden = false;
    meteorMilestonePanel.scrollTop = 0;
    activeInformation = { type: "milestone", selection: null };
    meteorMilestoneClose.focus({ preventScroll: true });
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
    openPlanetInformation(planet);
  });

  planetSystem.addEventListener("universe:open-milestone", (event) => {
    openMilestoneInformation(event.detail);
  });

  modalClose.addEventListener("click", () => closeActiveInformation());
  meteorMilestoneClose.addEventListener("click", () => closeActiveInformation());

  document.addEventListener("click", (event) => {
    if (!activeInformation) {
      return;
    }

    if (suppressClickAfterDrag && event.detail > 0) {
      suppressClickAfterDrag = false;
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    suppressClickAfterDrag = false;

    if (
      event.target instanceof Node &&
      (modalClose.contains(event.target) || meteorMilestoneClose.contains(event.target))
    ) {
      return;
    }

    const target = event.target instanceof Element ? event.target : null;
    const selection = target?.closest("[data-modal]");
    if (selection && planetSystem.contains(selection)) {
      event.preventDefault();
      event.stopPropagation();
      openPlanetInformation(selection);
      return;
    }

    if (target?.closest("[data-milestone]")) {
      return;
    }

    if (isInsideActivePanel(event.clientX, event.clientY)) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }

    closeActiveInformation(false);
  }, true);

  document.addEventListener("wheel", (event) => {
    if (!activeInformation || !isInsideActivePanel(event.clientX, event.clientY)) {
      return;
    }

    const panel = activeInformation.type === "planet" ? modalPanel : meteorMilestonePanel;
    panel.scrollTop += event.deltaY;
    event.preventDefault();
  }, { capture: true, passive: false });

  let lastTouchY = null;
  document.addEventListener("touchstart", (event) => {
    const touch = event.touches[0];
    lastTouchY = activeInformation && touch && isInsideActivePanel(touch.clientX, touch.clientY)
      ? touch.clientY
      : null;
  }, { capture: true, passive: true });

  document.addEventListener("touchmove", (event) => {
    const touch = event.touches[0];
    if (!activeInformation || lastTouchY === null || !touch) {
      return;
    }

    const panel = activeInformation.type === "planet" ? modalPanel : meteorMilestonePanel;
    panel.scrollTop += lastTouchY - touch.clientY;
    lastTouchY = touch.clientY;
    event.preventDefault();
  }, { capture: true, passive: false });

  document.addEventListener("touchend", () => {
    lastTouchY = null;
  }, { capture: true, passive: true });

  document.addEventListener("keydown", (event) => {
    if (!activeInformation) {
      return;
    }

    if (event.key === "Escape") {
      event.preventDefault();
      closeActiveInformation();
      return;
    }

    const panel = activeInformation.type === "planet" ? modalPanel : meteorMilestonePanel;
    if (event.key === "PageDown" || event.key === "ArrowDown") {
      panel.scrollTop += panel.clientHeight * 0.75;
      event.preventDefault();
      return;
    }

    if (event.key === "PageUp" || event.key === "ArrowUp") {
      panel.scrollTop -= panel.clientHeight * 0.75;
      event.preventDefault();
      return;
    }

    if (event.key === "Tab") {
      const focusTargets = activeInformation.type === "planet"
        ? [modalClose, ...planetSystem.querySelectorAll("[data-modal]")]
        : [meteorMilestoneClose];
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
    closeActiveInformation();
  });

  universeModal.addEventListener("close", () => {
    if (activeInformation?.type === "planet") {
      activeInformation = null;
    }
  });

  const repositionOpenModal = () => {
    if (activeInformation?.type === "planet" && universeModal.open) {
      placeModal(activeInformation.selection);
    }
  };

  window.addEventListener("resize", repositionOpenModal, { passive: true });
  window.addEventListener("scroll", repositionOpenModal, { passive: true });
}
