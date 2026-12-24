import type { CSSProperties } from 'react';
import type { Player } from '@/types/game';
import PlayerCard from '@/components/PlayerCard';

interface PlayersPanelProps {
  players: Player[];
  activePlayerId: number | null;
  onPlayerSelect: (playerId: number) => void;
}

export default function PlayersPanel({
  players,
  activePlayerId,
  onPlayerSelect,
}: PlayersPanelProps) {
  const active = players.findIndex(player => player.id === activePlayerId);
  return (
    <section
      className={`players ${players.length > 6 ? 'is-crowded' : ''}`}
      data-nav-row
      aria-label="Игроки"
      style={{ '--count': players.length, '--active': Math.max(active, 0) } as CSSProperties}
    >
      <span className={`players-plate ${active >= 0 ? 'is-on' : ''}`} aria-hidden="true" />
      {players.map(player => (
        <PlayerCard
          key={player.id}
          player={player}
          isActive={player.id === activePlayerId}
          onClick={() => onPlayerSelect(player.id)}
        />
      ))}
    </section>
  );
}
