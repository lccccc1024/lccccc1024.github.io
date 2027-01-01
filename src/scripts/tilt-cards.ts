type TiltWindow = Window & {
  __xianhuaTiltCleanup?: () => void;
  __xianhuaTiltPageBound?: boolean;
  __xianhuaNavId?: number;
};

const MAX_TILT_DEG = 5.5;
const win = window as TiltWindow;
let lastTiltNavId = -1;

export function cleanupTiltCards() {
  if (win.__xianhuaTiltCleanup) {
    win.__xianhuaTiltCleanup();
    win.__xianhuaTiltCleanup = undefined;
  }
}

export function initTiltCards() {
  cleanupTiltCards();

  const cards = Array.from(document.querySelectorAll<HTMLElement>('.tilt-card'));
  if (!cards.length) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (reducedMotion || !finePointer) return;

  const cleanups: Array<() => void> = [];
  const rafs = new Set<number>();

  for (const card of cards) {
    let rafId = 0;
    let rect: DOMRect | null = null;
    let px = 0.5;
    let py = 0.5;

    const invalidate = () => {
      rect = null;
    };

    const apply = () => {
      rafId = 0;
      const ry = (px - 0.5) * 2 * MAX_TILT_DEG;
      const rx = (0.5 - py) * 2 * MAX_TILT_DEG;
      card.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
      card.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
      card.style.setProperty('--gx', `${(px * 100).toFixed(1)}%`);
      card.style.setProperty('--gy', `${(py * 100).toFixed(1)}%`);
    };

    const onEnter = () => {
      rect = card.getBoundingClientRect();
    };

    const onMove = (e: PointerEvent) => {
      if (!rect) rect = card.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      px = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      py = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
      card.classList.add('is-tilting');
      if (!rafId) {
        rafId = requestAnimationFrame(() => {
          rafs.delete(rafId);
          apply();
        });
        rafs.add(rafId);
      }
    };

    const onLeave = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafs.delete(rafId);
        rafId = 0;
      }
      rect = null;
      card.classList.remove('is-tilting');
      card.style.setProperty('--rx', '0deg');
      card.style.setProperty('--ry', '0deg');
      card.style.setProperty('--gx', '50%');
      card.style.setProperty('--gy', '50%');
    };

    card.addEventListener('pointerenter', onEnter);
    card.addEventListener('pointermove', onMove, { passive: true });
    card.addEventListener('pointerleave', onLeave);
    window.addEventListener('scroll', invalidate, { passive: true });
    window.addEventListener('resize', invalidate, { passive: true });
    cleanups.push(() => {
      card.classList.remove('is-tilting');
      card.removeEventListener('pointerenter', onEnter);
      card.removeEventListener('pointermove', onMove);
      card.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('scroll', invalidate);
      window.removeEventListener('resize', invalidate);
    });
  }

  win.__xianhuaTiltCleanup = () => {
    for (const id of rafs) cancelAnimationFrame(id);
    rafs.clear();
    for (const fn of cleanups) fn();
  };
}

export function bindTiltCardsPage() {
  if (win.__xianhuaTiltPageBound) return;
  win.__xianhuaTiltPageBound = true;
  document.addEventListener('astro:before-swap', () => {
    lastTiltNavId = -1;
    cleanupTiltCards();
  });
  document.addEventListener('astro:page-load', () => {
    const navId = win.__xianhuaNavId || 0;
    if (lastTiltNavId === navId) return;
    lastTiltNavId = navId;
    initTiltCards();
  });
}
