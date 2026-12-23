import { useLayoutEffect, useRef } from 'react';
import { stage, type OrnamentSpec } from '@/stage/stage';

interface OrnamentProps extends OrnamentSpec {
  id: string;
  className?: string;
}

/** Место, куда сцена кладёт стеклянный шар. Сам шар рисует WebGL. */
export default function Ornament({ id, className = '', ...spec }: OrnamentProps) {
  const ref = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const el = ref.current!;
    stage.mount(id, el);
    return () => stage.unmount(id, el);
  }, [id]);

  useLayoutEffect(() => {
    stage.update(id, spec);
  });

  // Цвета для запасного CSS-шара, когда WebGL недоступен
  const [r, g, b] = spec.tint.map(v => Math.round(Math.pow(v, 0.6) * 255));
  const light = r * 0.3 + g * 0.59 + b * 0.11 > 150;
  return (
    <span
      ref={ref}
      className={`ornament ${className}`}
      data-label={spec.label}
      style={
        {
          '--tint': `rgb(${r} ${g} ${b})`,
          '--label': light ? '#2a0410' : '#fff6ea',
          '--level': `${(spec.level ?? 1) * 100}%`,
        } as React.CSSProperties
      }
      aria-hidden="true"
    />
  );
}
