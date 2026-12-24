import type { MouseEvent } from 'react';
import type { Player } from '@/types/game';
import RollingNumber from '@/components/RollingNumber';
import { nameFit } from '@/lib/crowd';

/** Что показать у игрока вместо счёта: ставку или ответ. */
export interface PlayerMark {
  value: string;
  label: string;
  tone?: 'right' | 'wrong' | 'placed';
}

interface PlayerCardProps {
  player: Player;
  isActive: boolean;
  mark?: PlayerMark;
  onClick: (event: MouseEvent<HTMLButtonElement>) => void;
}

export default function PlayerCard({ player, isActive, mark, onClick }: PlayerCardProps) {
  return (
    <button
      type="button"
      className={`player ${isActive ? 'is-active' : ''} ${mark?.tone ? `is-${mark.tone}` : ''}`}
      style={nameFit(player.name)}
      aria-pressed={isActive}
      onClick={onClick}
    >
      <span className="player-name">
        <span className="player-word">{player.name}</span>
        {isActive && <span className="player-turn">ходит</span>}
      </span>
      {mark ? (
        <span className="player-score">
          <span className="sr-only">{mark.label}</span>
          <span aria-hidden="true" className="rolling-row">{mark.value}</span>
        </span>
      ) : (
        <RollingNumber value={player.score} className="player-score" />
      )}
    </button>
  );
}
