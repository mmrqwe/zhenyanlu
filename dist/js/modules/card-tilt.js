/**
 * Attach smooth 3D pointer-tracking tilt and foil glare coordinates to a card tilt wrapper.
 *
 * @param {HTMLElement} tiltEl
 * @param {{ maxRotateX?: number, maxRotateY?: number }} [options]
 * @returns {() => void} Cleanup callback.
 */
export function attachCardTilt(tiltEl, { maxRotateX = 11, maxRotateY = 13 } = {}) {
  const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (!canHover || reducedMotion) {
    return () => {};
  }

  let rafPending = false;
  let latestEvent = null;

  function update() {
    rafPending = false;
    if (!latestEvent) return;

    const rect = tiltEl.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const px = Math.max(0, Math.min(1, (latestEvent.clientX - rect.left) / rect.width));
    const py = Math.max(0, Math.min(1, (latestEvent.clientY - rect.top) / rect.height));

    const rx = (0.5 - py) * 2 * maxRotateX;
    const ry = (px - 0.5) * 2 * maxRotateY;

    tiltEl.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
    tiltEl.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
    tiltEl.style.setProperty('--gx', `${(px * 100).toFixed(1)}%`);
    tiltEl.style.setProperty('--gy', `${(py * 100).toFixed(1)}%`);
    tiltEl.style.setProperty('--glare-op', '1');
  }

  function onPointerMove(event) {
    latestEvent = event;
    if (!rafPending) {
      rafPending = true;
      requestAnimationFrame(update);
    }
  }

  function onPointerLeave() {
    latestEvent = null;
    tiltEl.style.setProperty('--rx', '0deg');
    tiltEl.style.setProperty('--ry', '0deg');
    tiltEl.style.setProperty('--gx', '50%');
    tiltEl.style.setProperty('--gy', '50%');
    tiltEl.style.setProperty('--glare-op', '0');
  }

  tiltEl.addEventListener('pointermove', onPointerMove, { passive: true });
  tiltEl.addEventListener('pointerleave', onPointerLeave, { passive: true });

  return () => {
    tiltEl.removeEventListener('pointermove', onPointerMove);
    tiltEl.removeEventListener('pointerleave', onPointerLeave);
  };
}
