import { useEffect, type CSSProperties } from 'react';
import type { Player } from '@/types/game';
import { Button } from '@/components/ui/button';
import Ornament from '@/components/Ornament';
import RollingNumber from '@/components/RollingNumber';
import { MATERIAL, MIRROR } from '@/stage/palette';
import { crowdGrid, isCrowd, nameFit } from '@/lib/crowd';
import { fitSize } from '@/lib/fitSize';
import { plural } from '@/lib/utils';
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
  // Когда поровну почти у всех, имена не вместить: они остаются в списке внизу
  const draw = winners.length > 4;
  const rest = draw ? ranked : ranked.filter(p => p.score !== best);
  const crowd = isCrowd(rest.length);
  const names = draw
    ? 'Победила дружба'
    : winners.map(p => p.name).join(', ').replace(/, ([^,]*)$/, ' и\u00a0$1');
  const label = draw
    ? `Поровну очков: ${plural(winners.length, 'игрок', 'игрока', 'игроков')}`
    : winners.length > 2 ? 'Общая победа'
    : winners.length > 1 ? 'Победа пополам'
    : `Победа в викторине ${year}`;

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
      <div className={`finale-winner ${winners.length > 2 ? 'is-shared' : ''}`}>
        <p className="finale-label">{label}</p>
        <h1
          className="finale-name"
          style={{
            // Три и четыре имени встают в две строки
            '--size': Math.min(19, ((winners.length > 2 && !draw ? 2 : 1) * 108) / Math.max(names.length, 5)),
            // На телефоне имена переносятся, поэтому важно только самое длинное слово
            '--narrow': fitSize(names, { line: 84, steps: [[Infinity, 13]] }),
          } as CSSProperties}
        >
          {names}
        </h1>
        <RollingNumber value={best} className="finale-score" />
      </div>
      <footer className={`finale-foot ${crowd ? 'is-full' : ''}`}>
        <ol
          className={`finale-rest ${crowd ? 'is-full' : rest.length > 4 ? 'is-crowded' : ''}`}
          style={crowd ? crowdGrid(rest, rest.length > 14 ? 7 : Math.ceil(rest.length / 2), 94) : undefined}
        >
          {rest.map(player => (
            <li key={player.id} style={nameFit(player.name, 3)}>
              <span className="player-name">
                {crowd && <span className="finale-place">{1 + ranked.filter(p => p.score > player.score).length}</span>}
                <span className="player-word">{player.name}</span>
              </span>
              <RollingNumber value={player.score} className="scorer-score" />
            </li>
          ))}
        </ol>
        <Button variant="outline" size="lg" onClick={onReset}>Сыграть ещё раз</Button>
      </footer>
    </main>
  );
}
