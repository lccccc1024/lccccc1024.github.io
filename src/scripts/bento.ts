type BentoWindow = Window & {
  __xianhuaBentoCleanup?: () => void;
};

const win = window as BentoWindow;

function animateCount(el: HTMLElement, duration = 650, registerRaf: (id: number) => void) {
  const target = Number(el.dataset.countUp);
  if (!Number.isFinite(target)) return;
  const decimals = Number(el.dataset.decimals || '0');
  const suffix = el.dataset.suffix || '';
  const start = performance.now();

  const format = (v: number) => {
    const fixed = decimals > 0 ? v.toFixed(decimals) : String(Math.round(v));
    return `${fixed}${suffix}`;
  };

  el.textContent = format(0);

  const tick = (now: number) => {
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    el.textContent = format(target * eased);
    if (t < 1) {
      registerRaf(requestAnimationFrame(tick));
    } else {
      el.textContent = format(target);
    }
  };

  registerRaf(requestAnimationFrame(tick));
}

export function initBento() {
  if (win.__xianhuaBentoCleanup) {
    win.__xianhuaBentoCleanup();
    win.__xianhuaBentoCleanup = undefined;
  }

  const grid = document.querySelector<HTMLElement>('.bento-grid');
  if (!grid) return;

  const cleanups: Array<() => void> = [];
  const rafIds: number[] = [];
  const registerRaf = (id: number) => rafIds.push(id);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  // 1. 鼠标跟随边框微光（仅桌面端精确指针且未减弱动效）
  if (finePointer && !reducedMotion) {
    const cards = Array.from(grid.querySelectorAll<HTMLElement>('.bento-card'));
    let moveRaf = 0;
    let lastX = -999;
    let lastY = -999;

    const flush = () => {
      moveRaf = 0;
      for (const card of cards) {
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${lastX - rect.left}px`);
        card.style.setProperty('--my', `${lastY - rect.top}px`);
      }
    };

    const onMove = (e: PointerEvent) => {
      lastX = e.clientX;
      lastY = e.clientY;
      if (!moveRaf) {
        moveRaf = requestAnimationFrame(flush);
        registerRaf(moveRaf);
      }
    };

    const onLeave = () => {
      if (moveRaf) {
        cancelAnimationFrame(moveRaf);
        moveRaf = 0;
      }
      for (const card of cards) {
        card.style.setProperty('--mx', '-999px');
        card.style.setProperty('--my', '-999px');
      }
    };

    grid.addEventListener('pointermove', onMove, { passive: true });
    grid.addEventListener('pointerleave', onLeave);
    cleanups.push(() => {
      grid.removeEventListener('pointermove', onMove);
      grid.removeEventListener('pointerleave', onLeave);
    });
  }

  // 2. 视口数字平滑递增
  const counters = Array.from(grid.querySelectorAll<HTMLElement>('[data-count-up]'));
  if (!reducedMotion && counters.length && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const el = entry.target as HTMLElement;
          if (!el.dataset.counted) {
            el.dataset.counted = '1';
            animateCount(el, 650, registerRaf);
          }
          observer.unobserve(el);
        }
      },
      { threshold: 0.25 }
    );
    for (const el of counters) observer.observe(el);
    cleanups.push(() => observer.disconnect());
  }

  // 3. 「随便看看」点击轻微旋转反馈
  const randomBtn = grid.querySelector<HTMLAnchorElement>('.bento-random-btn');
  if (randomBtn) {
    const onClick = () => {
      randomBtn.classList.add('is-spinning');
      window.setTimeout(() => randomBtn.classList.remove('is-spinning'), 420);
    };
    randomBtn.addEventListener('click', onClick);
    cleanups.push(() => randomBtn.removeEventListener('click', onClick));
  }

  win.__xianhuaBentoCleanup = () => {
    for (const id of rafIds) cancelAnimationFrame(id);
    for (const fn of cleanups) fn();
  };
}

export function cleanupBento() {
  if (win.__xianhuaBentoCleanup) {
    win.__xianhuaBentoCleanup();
    win.__xianhuaBentoCleanup = undefined;
  }
}
