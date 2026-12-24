import { useEffect } from 'react';
import type { Player } from '@/types/game';
import { Button } from '@/components/ui/button';
import Ornament from '@/components/Ornament';
import RollingNumber from '@/components/RollingNumber';
import { MATERIAL, MIRROR } from '@/stage/palette';
import { fitSize } from '@/lib/fitSize';
import { stage } from '@/stage/stage';

interface FinaleProps {
  year: number;
  players: Player[];
  onReset: () => void;
}

export default function Finale({ year, players, onReset }: FinaleProps) {
  const ranked = [...players].sort((a, b) => b.score - a.score);
  const best = ranked[0].score;
  const winners = ranked.filter(p => p.score === best);
  const rest = ranked.filter(p => p.score !== best);
  const names = winners.map(p => p.name).join(' и ');

  useEffect(() => {
    stage.shower(260);
    const timer = setInterval(() => stage.shower(70), 2600);
    return () => clearInterval(timer);
  }, []);

  return (
    <main className="finale">
      <div className="finale-ball">
        <Ornament id="cover" material={MATERIAL.mirror} tint={MIRROR} hang sparkle entry="drop" />
      </div>
      <div className="finale-winner">
        <p className="finale-label">{winners.length > 1 ? 'Победа пополам' : `Победа в викторине ${year}`}</p>
        <h1
          className="finale-name"
          style={{
            '--size': Math.min(19, 108 / Math.max(names.length, 5)),
            // На телефоне имена переносятся, поэтому важно только самое длинное слово
            '--narrow': fitSize(names, { line: 84, steps: [[Infinity, 13]] }),
          } as React.CSSProperties}
        >
          {names}
        </h1>
        <RollingNumber value={best} className="finale-score" />
      </div>
      <footer className="finale-foot">
        <ol className={`finale-rest ${rest.length > 4 ? 'is-crowded' : ''}`}>
          {rest.map(player => (
            <li key={player.id}>
              <span className="player-name">{player.name}</span>
              <RollingNumber value={player.score} className="scorer-score" />
            </li>
          ))}
        </ol>
        <Button variant="outline" size="lg" onClick={onReset}>Сыграть ещё раз</Button>
      </footer>
    </main>
  );
}
