import type { Player } from '@/types/game';
import Ornament from '@/components/Ornament';
import RollingNumber from '@/components/RollingNumber';
import { crowdGrid, isCrowd, nameFit } from '@/lib/crowd';
import { MATERIAL } from '@/stage/palette';

interface CatInBagModalProps {
  questionId: string;
  players: Player[];
  currentPlayerId: number | null;
  pointValue: number;
  onSelectPlayer: (playerId: number) => void;
}

export default function CatInBagModal({
  questionId,
  players,
  currentPlayerId,
  pointValue,
  onSelectPlayer,
}: CatInBagModalProps) {
  const otherPlayers = players.filter(p => p.id !== currentPlayerId);
  const crowd = isCrowd(otherPlayers.length);

  return (
    <main className={`catbag ${crowd ? 'is-full' : ''}`}>
      <div className="catbag-ball">
        <Ornament id={questionId} material={MATERIAL.cat} tint={[0.02, 0.015, 0.02]} look entry="pop" />
      </div>
      <div className="catbag-words">
        <h1 className="catbag-title">Кот в&nbsp;мешке</h1>
        <p className="catbag-note">
          Этот вопрос за {pointValue} очков нужно отдать другому. Он&nbsp;и&nbsp;получит очки, и&nbsp;потеряет.
        </p>
        <div
          className="catbag-players"
          style={crowd ? crowdGrid(otherPlayers, otherPlayers.length > 12 ? 5 : 4, 60) : undefined}
        >
          {otherPlayers.map(player => (
            <button
              key={player.id}
              type="button"
              className="catbag-player"
              style={nameFit(player.name)}
              onClick={() => onSelectPlayer(player.id)}
            >
              <span className="player-word">{player.name}</span>
              <RollingNumber value={player.score} className="catbag-score" />
            </button>
          ))}
        </div>
      </div>
    </main>
  );
}
