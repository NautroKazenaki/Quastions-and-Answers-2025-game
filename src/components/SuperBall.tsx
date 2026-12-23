import type { ReactNode } from 'react';
import type { SuperGameTheme } from '@/types/game';
import Ornament from '@/components/Ornament';
import { SUPER_FINISHES } from '@/stage/palette';
import { typo } from '@/lib/utils';

interface SuperBallProps {
  theme: SuperGameTheme;
  index: number;
  children?: ReactNode;
}

/** Последний оставшийся шар: он переезжает с экрана тем и висит до конца супер-игры. */
export default function SuperBall({ theme, index, children }: SuperBallProps) {
  const finish = SUPER_FINISHES[Math.max(0, index) % SUPER_FINISHES.length];
  return (
    <aside className="superball">
      <span className="superball-slot">
        <Ornament
          id={`super:${theme.name}`}
          material={finish.material}
          tint={finish.tint}
          hang
          entry="drop"
        />
      </span>
      <p className="superball-name">{typo(theme.name)}</p>
      {children}
    </aside>
  );
}
