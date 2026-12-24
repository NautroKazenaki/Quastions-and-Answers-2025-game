import type { CSSProperties } from 'react';
import type { Player, SuperGameTheme } from '@/types/game';
import { Button } from '@/components/ui/button';
import Ornament from '@/components/Ornament';
import { SUPER_FINISHES } from '@/stage/palette';
import { stage } from '@/stage/stage';
import { isCrowd } from '@/lib/crowd';
import { fitSize, TOPIC } from '@/lib/fitSize';
import { typo } from '@/lib/utils';

interface ThemeEliminationProps {
  themes: SuperGameTheme[];
  eliminatedThemes: string[];
  players: Player[];
  currentPlayerIndex: number;
  onEliminateTheme: (themeName: string) => void;
  onComplete: () => void;
}

/** На какой высоте висит каждый шар, в единицах --u. */
const HEIGHTS = [6.5, 14, 3, 11, 4.5, 14.5];

export default function ThemeElimination({
  themes,
  eliminatedThemes,
  players,
  currentPlayerIndex,
  onEliminateTheme,
  onComplete,
}: ThemeEliminationProps) {
  const eligiblePlayers = players.filter(p => p.score > 0);
  const currentPlayer = eligiblePlayers[currentPlayerIndex];
  const remainingThemes = themes.filter(t => !eliminatedThemes.includes(t.name));
  const finalTheme = remainingThemes.length === 1 ? remainingThemes[0] : null;

  // Большой компании показываем только тех, кому ещё достанется тема
  const crowd = isCrowd(eligiblePlayers.length);
  const shown = crowd
    ? remainingThemes.slice(1).map((_, i) => eligiblePlayers[(currentPlayerIndex + i) % eligiblePlayers.length])
    : eligiblePlayers;

  return (
    <main className="cut">
      <div className="cut-themes" style={{ '--count': themes.length } as CSSProperties}>
        {themes.map((theme, index) => {
          const isEliminated = eliminatedThemes.includes(theme.name);
          const isLast = finalTheme === theme;
          const id = `super:${theme.name}`;
          const finish = SUPER_FINISHES[index % SUPER_FINISHES.length];

          return (
            <button
              key={theme.name}
              type="button"
              data-nav="near"
              className={`cut-theme ${isEliminated ? 'is-cut' : ''} ${isLast ? 'is-last' : ''}`}
              style={{ '--drop': HEIGHTS[index % HEIGHTS.length] } as CSSProperties}
              onClick={() => onEliminateTheme(theme.name)}
              disabled={isEliminated || isLast}
              aria-label={isEliminated ? `${theme.name}: вычеркнута` : `Вычеркнуть тему: ${theme.name}`}
              onPointerEnter={() => stage.hover(id, true)}
              onPointerLeave={() => stage.hover(id, false)}
              onFocus={() => stage.hover(id, true)}
              onBlur={() => stage.hover(id, false)}
            >
              <span className="cut-ball">
                {!isEliminated && (
                  <Ornament
                    id={id}
                    material={finish.material}
                    tint={finish.tint}
                    hang
                    entry="drop"
                    delay={index * 0.12}
                  />
                )}
              </span>
              <span className="cut-name" style={{ '--size': fitSize(theme.name, TOPIC) } as CSSProperties}>
                {typo(theme.name)}
              </span>
            </button>
          );
        })}
      </div>

      <footer className={`cut-foot ${crowd ? 'is-full' : ''}`}>
        {finalTheme ? (
          <>
            <h1 className="cut-title">Тема выбрана</h1>
            <Button size="xl" onClick={onComplete} data-nav="next">Перейти к ставкам</Button>
          </>
        ) : (
          <>
            <h1 className="cut-title">
              {currentPlayer?.name}, срежьте лишнюю тему
            </h1>
            <ul
              className={`cut-players ${!crowd && eligiblePlayers.length > 5 ? 'is-crowded' : ''}`}
              aria-label={crowd ? 'Кто вычёркивает следующим' : 'Участники супер-игры'}
            >
              {shown.map(player => (
                <li key={player.id} className={player === currentPlayer ? 'is-active' : ''}>
                  <span className="cut-who">{player.name}</span>
                  <span>{player.score}</span>
                </li>
              ))}
              {crowd && <li className="cut-more">и ещё {eligiblePlayers.length - shown.length}<br />ждут ставок</li>}
            </ul>
          </>
        )}
      </footer>
    </main>
  );
}
