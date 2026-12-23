import type { Player } from '@/types/game';
import RollingNumber from '@/components/RollingNumber';

interface PlayerCardProps {
  player: Player;
  isActive: boolean;
  onClick: () => void;
}

export default function PlayerCard({ player, isActive, onClick }: PlayerCardProps) {
  return (
    <button
      type="button"
      className={`player ${isActive ? 'is-active' : ''}`}
      aria-pressed={isActive}
      onClick={onClick}
    >
      <span className="player-name">
        {player.name}
        {isActive && <span className="player-turn">ходит</span>}
      </span>
      <RollingNumber value={player.score} className="player-score" />
    </button>
  );
}
