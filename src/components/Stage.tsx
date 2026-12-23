import { useEffect, useRef } from 'react';
import { stage } from '@/stage/stage';
import type { World } from '@/stage/palette';

interface StageProps {
  world: World;
  /** 0 — живой шёлк, 1 — ровный фон под текст. */
  calm: number;
}

export default function Stage({ world, calm }: StageProps) {
  const backRef = useRef<HTMLCanvasElement>(null);
  const frontRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    document.documentElement.dataset.world = world;
    stage.setWorld(world, calm);
  }, [world, calm]);

  useEffect(() => {
    try {
      return stage.start(backRef.current!, frontRef.current!);
    } catch (error) {
      // Без WebGL2 игра остаётся рабочей: шары рисует CSS
      console.warn(error);
      document.documentElement.classList.add('no-gl');
    }
  }, []);

  return (
    <>
      <canvas ref={backRef} className="stage-back" aria-hidden="true" />
      <canvas ref={frontRef} className="stage-front" aria-hidden="true" />
    </>
  );
}
