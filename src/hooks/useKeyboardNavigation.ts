import { useEffect } from 'react';
import { stage } from '@/stage/stage';

/**
 * Управление с пульта и клавиатуры.
 *
 * Стрелка переводит фокус на ближайший элемент в свою сторону, поэтому новым экранам
 * ничего настраивать не нужно. Подсказки, куда встать, когда фокус пропал:
 *   data-nav="next"   главный следующий шаг
 *   data-nav="near"   равноценные элементы: выбираем ближайший к прошлому месту
 *   data-nav="start"  с чего начать экран
 *   data-nav-back     куда переводит Esc
 *   data-nav-row      ряд, куда входят только стрелками вверх и вниз
 */
const FOCUSABLE = 'button:not(:disabled), input:not(:disabled), video';

const ARROWS: Record<string, readonly [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

interface Point { x: number; y: number }

let usingKeys = false;
let screen = '';
const spots = new Map<string, Point>();

const center = (el: Element): Point => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};

const getScope = () =>
  document.querySelector<HTMLElement>('dialog[open]') ?? document.querySelector<HTMLElement>('main');

const getFocusable = (scope: HTMLElement) =>
  [...scope.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(el => el.getClientRects().length > 0);

function getFocused(scope: HTMLElement): HTMLElement | null {
  const el = document.activeElement;
  return el instanceof HTMLElement && el !== scope && scope.contains(el) && !el.matches(':disabled') ? el : null;
}

function moveTo(el: HTMLElement | undefined) {
  if (!el) return;
  el.focus();
  const { x, y } = center(el);
  stage.point(x, y);
}

/** Куда поставить фокус, если его ещё нет или прошлый элемент исчез. */
function findLanding(scope: HTMLElement): HTMLElement | undefined {
  const all = getFocusable(scope);
  const marked = (name: string) => all.filter(el => el.dataset.nav === name);
  const near = marked('near');
  const spot = spots.get(screen);

  if (spot && near.length > 0) {
    const distance = (el: HTMLElement) => {
      const { x, y } = center(el);
      return Math.hypot(x - spot.x, y - spot.y);
    };
    near.sort((a, b) => distance(a) - distance(b));
  }
  const found = marked('next')[0] ?? (spot && near[0]) ?? marked('start')[0] ?? near[0];
  // Разметка есть, а встать некуда: экран вот-вот сменится, лучше подождать
  return found ?? (scope.querySelector('[data-nav]') ? undefined : all[0]);
}

function findNeighbour(from: HTMLElement, [dx, dy]: readonly [number, number], scope: HTMLElement) {
  const a = from.getBoundingClientRect();
  const start = center(from);
  const row = from.closest('[data-nav-row]');
  let best: HTMLElement | undefined;
  let bestScore = Infinity;

  for (const el of getFocusable(scope)) {
    if (el === from || (dx && el.closest('[data-nav-row]') !== row)) continue;
    const b = el.getBoundingClientRect();
    const end = center(el);
    // gap: просвет вдоль стрелки, aside: промах поперёк неё
    const gap = dx ? (dx > 0 ? b.left - a.right : a.left - b.right) : dy > 0 ? b.top - a.bottom : a.top - b.bottom;
    const aside = dx ? Math.max(0, b.top - a.bottom, a.top - b.bottom) : Math.max(0, b.left - a.right, a.left - b.right);
    const ahead = (end.x - start.x) * dx + (end.y - start.y) * dy;
    const overlap = 0.3 * (dx ? Math.min(a.width, b.width) : Math.min(a.height, b.height));
    if (ahead <= 1 || gap < -overlap || aside > ahead * 1.5) continue;

    // Всё, что почти прямо по ходу, важнее того, что ближе, но сбоку
    const sideways = aside > ahead * 0.35 ? 1e5 : 0;

    const drift = dx ? Math.abs(end.y - start.y) : Math.abs(end.x - start.x);
    const score = sideways + Math.max(0, gap) + aside * 3 + drift * 0.15;
    if (score < bestScore) {
      best = el;
      bestScore = score;
    }
  }
  return best;
}

function handleKeyDown(event: KeyboardEvent) {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const scope = getScope();
  if (!scope) return;
  const focused = getFocused(scope);
  const arrow = ARROWS[event.key];

  if (arrow) {
    event.preventDefault();
    usingKeys = true;
    moveTo(focused ? findNeighbour(focused, arrow, scope) : findLanding(scope) ?? getFocusable(scope)[0]);
  } else if (event.key === 'Enter' || event.key === ' ') {
    usingKeys = true;
    if (event.repeat) {
      // Удержанная кнопка не должна проскочить через следующий экран
      event.preventDefault();
    } else if (!focused) {
      event.preventDefault();
      moveTo(findLanding(scope));
    } else if (focused instanceof HTMLVideoElement) {
      event.preventDefault();
      if (focused.paused) focused.play().catch(() => {});
      else focused.pause();
    }
  } else if (event.key === 'Escape' && !(scope instanceof HTMLDialogElement)) {
    const back = scope.querySelector<HTMLElement>('[data-nav-back]');
    if (back) {
      usingKeys = true;
      moveTo(back);
    }
  } else if (event.key === 'Tab') {
    usingKeys = true;
  }
}

function handlePointerDown() {
  usingKeys = false;
}

function handleFocusIn(event: FocusEvent) {
  if (event.target instanceof HTMLElement && event.target.closest('main')) {
    spots.set(screen, center(event.target));
  }
}

export function useKeyboardNavigation() {
  useEffect(() => {
    // Перехват до элемента: иначе стрелки достанутся полю ставки и видео
    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('pointerdown', handlePointerDown, true);
    document.addEventListener('focusin', handleFocusIn);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('pointerdown', handlePointerDown, true);
      document.removeEventListener('focusin', handleFocusIn);
    };
  }, []);

  // После каждой отрисовки: экран сменился или кнопка пропала, а играют с пульта
  useEffect(() => {
    const current = document.querySelector('main')?.className ?? '';
    if (current !== screen) {
      // Место на доске помним, чтобы после вопроса вернуться к тому же шару
      if (current === 'cover') spots.clear();
      else if (current !== 'table') spots.delete(current);
      screen = current;
    }
    const scope = getScope();
    if (usingKeys && scope && !getFocused(scope)) moveTo(findLanding(scope));
  });
}
