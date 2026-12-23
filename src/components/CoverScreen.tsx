import { Button } from '@/components/ui/button';
import Ornament from '@/components/Ornament';
import { MATERIAL, MIRROR } from '@/stage/palette';

interface CoverScreenProps {
  themeCount: number;
  questionCount: number;
  onStart: () => void;
}

export default function CoverScreen({ themeCount, questionCount, onStart }: CoverScreenProps) {
  return (
    <main className="cover">
      <h1 className="sr-only">Новогодняя викторина 2025</h1>
      <div className="cover-year" aria-hidden="true">
        <span className="cover-digit" style={{ '--i': 0 } as React.CSSProperties}>2</span>
        <span className="cover-zero">
          <Ornament id="cover" material={MATERIAL.mirror} tint={MIRROR} hang sparkle entry="drop" />
        </span>
        <span className="cover-digit" style={{ '--i': 1 } as React.CSSProperties}>2</span>
        <span className="cover-digit" style={{ '--i': 2 } as React.CSSProperties}>5</span>
      </div>
      <div className="cover-foot">
        <p className="cover-title" aria-hidden="true">Новогодняя викторина</p>
        <p className="cover-note">
          {themeCount} тем, {questionCount} вопросов и&nbsp;супер-игра под&nbsp;занавес
        </p>
        <Button size="xl" onClick={onStart} autoFocus>
          Начать игру
        </Button>
      </div>
    </main>
  );
}
