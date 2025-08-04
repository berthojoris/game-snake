/**
 * animations.js
 * Small helpers for UI feedback and particle effects.
 */

export function flashElement(el, color = '#00e7ff', ms = 150) {
  if (!el) return;
  const prev = el.style.boxShadow;
  el.style.boxShadow = `0 0 0 2px ${color}66, 0 0 18px ${color}55`;
  setTimeout(() => { el.style.boxShadow = prev; }, ms);
}

export function pulseText(el) {
  if (!el) return;
  el.animate(
    [{ transform: 'scale(1)', filter: 'brightness(1)' },
     { transform: 'scale(1.06)', filter: 'brightness(1.3)' },
     { transform: 'scale(1)', filter: 'brightness(1)' }],
    { duration: 350, easing: 'ease-out' }
  );
}

export function showOverlay(visibleEl, hiddenEl) {
  if (hiddenEl) hiddenEl.classList.add('hidden');
  if (visibleEl) visibleEl.classList.remove('hidden');
}

export function hideOverlay(overlay) {
  if (overlay) overlay.classList.add('hidden');
}

/* Simple confetti burst at (x,y) within a container */
export function confetti(container, x, y, count = 16) {
  if (!container) return;
  for (let i = 0; i < count; i++) {
    const p = document.createElement('div');
    const size = 4 + Math.random() * 4;
    p.style.position = 'absolute';
    p.style.left = `${x}px`;
    p.style.top = `${y}px`;
    p.style.width = `${size}px`;
    p.style.height = `${size}px`;
    p.style.borderRadius = '2px';
    p.style.background = randomConfettiColor();
    p.style.pointerEvents = 'none';
    container.appendChild(p);

    const tx = (Math.random() - 0.5) * 200;
    const ty = -Math.random() * 180 - 60;
    const rot = (Math.random() - 0.5) * 360;

    p.animate(
      [
        { transform: 'translate(0,0) rotate(0deg)', opacity: 1 },
        { transform: `translate(${tx}px, ${ty}px) rotate(${rot}deg)`, opacity: 0 }
      ],
      { duration: 900 + Math.random() * 500, easing: 'cubic-bezier(.22,.61,.36,1)' }
    ).onfinish = () => p.remove();
  }
}

function randomConfettiColor() {
  const palette = ['#00e7ff', '#7cff6b', '#ff4d6d', '#ffd166', '#a78bfa'];
  return palette[Math.floor(Math.random() * palette.length)];
}