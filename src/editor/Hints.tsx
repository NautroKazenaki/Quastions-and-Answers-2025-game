import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { Button } from '@/components/ui/button';
import { findStep, targetOf, type HintContext, type HintSettings, type HintStep, type Side } from './hintSteps';

const GAP = 16;
const EDGE = 10;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max));

/** Ставит облачко рядом с элементом: с нужной стороны, а если там тесно, то где есть место. */
function place(bubble: HTMLElement, anchor: DOMRect, prefer: Side, clear?: DOMRect) {
  const { offsetWidth: width, offsetHeight: height } = bubble;
  // На телефоне клавиатура закрывает низ страницы, поэтому смотрим на видимую часть
  const view = window.visualViewport;
  const top = view?.offsetTop ?? 0;
  const bottom = top + (view?.height ?? innerHeight);
  const room: Record<Side, number> = {
    top: anchor.top - top - height,
    bottom: bottom - anchor.bottom - height,
    left: anchor.left - width,
    right: innerWidth - anchor.right - width,
  };
  const order: Side[] = [prefer, 'bottom', 'top', 'right', 'left'];
  const side = order.find(s => room[s] >= GAP + EDGE) ?? (room.bottom > room.top ? 'bottom' : 'top');

  let x: number;
  let y: number;
  if (side === 'top' || side === 'bottom') {
    const point = anchor.left + Math.min(anchor.width / 2, 90);
    x = clamp(point - 56, EDGE, innerWidth - width - EDGE);
    y = side === 'top' ? anchor.top - height - GAP : anchor.bottom + GAP;
    bubble.style.setProperty('--arrow', `${clamp(point - x, 24, width - 24)}px`);
  } else {
    const point = anchor.top + anchor.height / 2;
    x = side === 'left' ? anchor.left - width - GAP : anchor.right + GAP;
    y = clamp(point - height / 2, top + EDGE, bottom - height - EDGE);
    bubble.style.setProperty('--arrow', `${clamp(point - y, 24, height - 24)}px`);
  }
  const covers = clear && x < clear.right && x + width > clear.left && y < clear.bottom && y + height > clear.top;
  if (covers) y = clear.bottom + GAP;
  y = clamp(y, top + EDGE, bottom - height - EDGE);
  // Отодвинутое облачко уже не рядом с элементом: на него указывает только рамка
  bubble.dataset.side = covers ? 'none' : side;
  bubble.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
}

/** Держит облачко у элемента, даже если страница прокрутилась или перестроилась. */
function useFollow(find: () => Element | null, side: Side, bubble: RefObject<HTMLElement | null>, ring?: RefObject<HTMLElement | null>, clear?: string) {
  const latest = useRef({ find, side });
  useLayoutEffect(() => {
    latest.current = { find, side };
  });
  useLayoutEffect(() => {
    let frame = 0;
    const follow = () => {
      const target = latest.current.find();
      const node = bubble.current;
      if (node) {
        node.style.visibility = target ? 'visible' : 'hidden';
        if (target) {
          const other = clear ? document.querySelector(clear) : null;
          place(node, target.getBoundingClientRect(), latest.current.side, other?.getBoundingClientRect());
        }
      }
      const frameNode = ring?.current;
      if (frameNode) {
        frameNode.style.visibility = target ? 'visible' : 'hidden';
        if (target) {
          const { left, top, width, height } = target.getBoundingClientRect();
          const radius = getComputedStyle(target).borderRadius;
          Object.assign(frameNode.style, {
            left: `${left}px`,
            top: `${top}px`,
            width: `${width}px`,
            height: `${height}px`,
            borderRadius: radius === '0px' ? '10px' : radius,
          });
        }
      }
      frame = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(frame);
  }, [bubble, ring, clear]);
}

interface HintsProps {
  context: HintContext;
  settings: HintSettings;
  onChange: (settings: HintSettings) => void;
}

/** Проводник по редактору: показывает на следующее дело и ждёт, пока его сделают. */
export default function Hints({ context, settings, onChange }: HintsProps) {
  const [focused, setFocused] = useState<Element | null>(null);

  useEffect(() => {
    const onFocus = (event: FocusEvent) => setFocused(event.type === 'focusin' ? (event.target as Element) : null);
    document.addEventListener('focusin', onFocus);
    document.addEventListener('focusout', onFocus);
    return () => {
      document.removeEventListener('focusin', onFocus);
      document.removeEventListener('focusout', onFocus);
    };
  }, []);

  const busy = (step: HintStep) => Boolean(focused?.matches('textarea, input') && focused.closest(targetOf(step)));
  const step = findStep(context, settings.seen, busy);

  const pass = (passed: HintStep) => {
    if (passed.last) return onChange({ on: false, seen: [] });
    const seen = [...settings.seen, passed.id];
    onChange({ on: true, seen });
    // Следующее поле сразу готово к вводу, целиться в него не нужно
    const next = findStep(context, seen, () => false);
    const field = next && document.querySelector(targetOf(next))?.querySelector<HTMLElement>('textarea, input[aria-label]');
    if (field) field.focus();
    else (document.activeElement as HTMLElement | null)?.blur();
  };

  return (
    <>
      {step && (
        <Bubble key={step.id} step={step} onPass={() => pass(step)} onOff={() => onChange({ on: false, seen: [] })} />
      )}
      <Tip skip={step && targetOf(step)} />
    </>
  );
}

function Bubble({ step, onPass, onOff }: { step: HintStep; onPass: () => void; onOff: () => void }) {
  const bubble = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLSpanElement>(null);
  const find = () => document.querySelector(targetOf(step));
  useFollow(find, step.side, bubble, ring, step.clear);

  const latest = useRef({ step, onPass });
  useEffect(() => {
    latest.current = { step, onPass };
  });
  useEffect(() => {
    const selector = targetOf(latest.current.step);
    const target = document.querySelector(selector);
    const rect = target?.getBoundingClientRect();
    if (rect && (rect.top < 0 || rect.bottom > innerHeight)) target?.scrollIntoView({ block: 'center', behavior: 'smooth' });

    // Человек сделал то, о чём просили: нажал на сам элемент
    const onClick = (event: MouseEvent) => {
      const { step: current, onPass: next } = latest.current;
      const hit = (event.target as Element).closest(selector);
      if (hit && !current.done && !current.last) next();
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  return (
    <>
      <span ref={ring} className="hint-ring" aria-hidden="true" />
      <div ref={bubble} className="hint" role="status" onMouseDown={event => event.preventDefault()}>
        <div className="hint-card">
          <p className="hint-text">{step.text}</p>
          <div className="hint-actions">
            {step.button && <Button onClick={onPass}>{step.button}</Button>}
            {!step.last && (
              <button type="button" className="hint-off" onClick={onOff}>Выключить подсказки</button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

/** Короткое пояснение к кнопке, на которую навели мышь или перешли с клавиатуры. */
function Tip({ skip }: { skip?: string }) {
  const [target, setTarget] = useState<Element | null>(null);

  useEffect(() => {
    let timer = 0;
    let pressed = '';
    const spot = (event: PointerEvent) => `${event.clientX},${event.clientY}`;
    const hide = () => {
      clearTimeout(timer);
      setTarget(null);
    };
    const show = (event: Event) => {
      const pointer = event instanceof PointerEvent ? event : null;
      // После нажатия экран сменился, а мышь стоит на месте: человек ни на что не наводил
      if (pointer && spot(pointer) === pressed) return;
      const touch = pointer !== null && pointer.pointerType !== 'mouse';
      const found = (event.target as Element).closest('[data-tip]');
      if (event.type === 'focusin' && !found?.matches(':focus-visible')) return;
      hide();
      if (found && !touch) timer = window.setTimeout(() => setTarget(found), 350);
    };
    const press = (event: PointerEvent) => {
      pressed = spot(event);
      hide();
    };
    document.addEventListener('pointerover', show);
    document.addEventListener('focusin', show);
    document.addEventListener('focusout', hide);
    document.addEventListener('pointerdown', press);
    document.addEventListener('keydown', hide);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('pointerover', show);
      document.removeEventListener('focusin', show);
      document.removeEventListener('focusout', hide);
      document.removeEventListener('pointerdown', press);
      document.removeEventListener('keydown', hide);
    };
  }, []);

  if (!target || (skip && target.closest(skip))) return null;
  return <TipBubble key={target.getAttribute('data-tip')} target={target} />;
}

function TipBubble({ target }: { target: Element }) {
  const bubble = useRef<HTMLDivElement>(null);
  useFollow(() => (target.isConnected ? target : null), 'top', bubble);
  return (
    <div ref={bubble} className="hint is-tip" role="tooltip">
      <div className="hint-card">{target.getAttribute('data-tip')}</div>
    </div>
  );
}

export function HintSwitch({ settings, onChange }: { settings: HintSettings; onChange: (settings: HintSettings) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={settings.on}
      className="hint-switch"
      // Включили заново: ведём с начала
      onClick={() => onChange({ on: !settings.on, seen: [] })}
    >
      Подсказки
      <span className="hint-track" aria-hidden="true" />
    </button>
  );
}
