import type { CSSProperties, MouseEvent } from 'react';
import type { Player } from '@/types/game';
import PlayerCard, { type PlayerMark } from '@/components/PlayerCard';
import { crowdGrid, isCrowd } from '@/lib/crowd';

export interface PlayersPanelProps {
  players: Player[];
  activePlayerId: number | null;
  onPlayerSelect: (playerId: number, event: MouseEvent<HTMLButtonElement>) => void;
  label?: string;
  /** Для большой компании: сколько имён в ряду и какой ширины вся сетка. */
  columns?: number;
  width?: number;
  mark?: (player: Player) => PlayerMark | undefined;
}

export default function PlayersPanel({
  players,
  activePlayerId,
  onPlayerSelect,
  label = 'Игроки',
  columns = Math.ceil(players.length / 2),
  width = 94,
  mark,
}: PlayersPanelProps) {
  const active = players.findIndex(player => player.id === activePlayerId);
  const place = Math.max(active, 0);
  const crowd = isCrowd(players.length);
  const style = crowd
    ? { ...crowdGrid(players, columns, width), '--col': place % columns, '--row': Math.floor(place / columns) }
    : { '--count': players.length, '--active': place };

  return (
    <section
      className={`players ${crowd ? 'is-full' : players.length > 6 ? 'is-crowded' : ''}`}
      data-nav-row
      aria-label={label}
      style={style as CSSProperties}
    >
      <span className={`players-plate ${active >= 0 ? 'is-on' : ''}`} aria-hidden="true" />
      {players.map(player => (
        <PlayerCard
          key={player.id}
          player={player}
          isActive={player.id === activePlayerId}
          mark={mark?.(player)}
          onClick={event => onPlayerSelect(player.id, event)}
        />
      ))}
    </section>
  );
}
