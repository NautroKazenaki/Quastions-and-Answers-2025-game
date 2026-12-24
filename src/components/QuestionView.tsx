import type { CSSProperties, MouseEvent } from 'react';
import { Minus, Play, Plus, Square, X } from 'lucide-react';
import type { Player, Question, CatInBagState } from '@/types/game';
import { Button } from '@/components/ui/button';
import Ornament from '@/components/Ornament';
import QuestionBody from '@/components/QuestionBody';
import RollingNumber from '@/components/RollingNumber';
import Roster from '@/components/Roster';
import { CHAMPAGNE, CHAMPAGNE_HOT, MATERIAL } from '@/stage/palette';
import { stage } from '@/stage/stage';
import { isCrowd } from '@/lib/crowd';
import { typo } from '@/lib/utils';

interface QuestionViewProps {
  question: Question;
  themeName: string;
  pointValue: number;
  players: Player[];
  activePlayerId: number | null;
  timerSeconds: number;
  timerActive: boolean;
  timerTotal: number;
  onStartTimer: () => void;
  onStopTimer: () => void;
  onAwardPoints: (playerId: number, points: number) => void;
  onDeductPoints: (playerId: number, points: number) => void;
  onClose: () => void;
  onPlayerSelect: (playerId: number) => void;
  catInBagState: CatInBagState | null;
}

/** Где на экране проходит кромка шампанского: по ней цифры меняют цвет. */
function waterline(level: number): number {
  const surface = Math.asin(Math.max(-1, -1.02 + 1.76 * level));
  return (1 - Math.sin(surface + 0.3)) * 50;
}

export default function QuestionView({
  question,
  themeName,
  pointValue,
  players,
  activePlayerId,
  timerSeconds,
  timerActive,
  timerTotal,
  onStartTimer,
  onStopTimer,
  onAwardPoints,
  onDeductPoints,
  onClose,
  onPlayerSelect,
  catInBagState,
}: QuestionViewProps) {
  const level = timerSeconds / timerTotal;
  const urgent = timerActive && timerSeconds <= 5;

  const findPlayer = (id: number | null | undefined) => players.find(p => p.id === id);
  const receiver = catInBagState?.isActive ? findPlayer(catInBagState.selectedPlayerId) : undefined;
  const giver = findPlayer(catInBagState?.originalPlayerId);
  const answering = findPlayer(activePlayerId);

  const award = (event: MouseEvent<HTMLButtonElement>, playerId: number) => {
    const rect = event.currentTarget.getBoundingClientRect();
    stage.burst(rect.left + rect.width / 2, rect.top, 90);
    onAwardPoints(playerId, pointValue);
  };

  return (
    <main className={`question ${isCrowd(players.length) ? 'is-full' : ''}`}>
      <header className="question-head">
        <p className="question-theme">{typo(themeName)}</p>
        <p className="question-value">{pointValue} очков</p>
        {receiver && (
          <p className="question-cat">
            Кот в мешке{giver ? `: ${giver.name} → ${receiver.name}` : ` для игрока ${receiver.name}`}
          </p>
        )}
        <Button variant="ghost" onClick={onClose} className="question-close" data-nav-back>
          <X />
          Закрыть вопрос
        </Button>
      </header>

      <QuestionBody text={question.text} media={question.media} answer={question.answer} />

      <aside className={`timer ${urgent ? 'is-urgent' : ''}`} aria-label="Таймер">
        <div className="timer-glass">
          <Ornament
            id={question.id}
            material={MATERIAL.vessel}
            tint={timerSeconds <= 5 ? CHAMPAGNE_HOT : CHAMPAGNE}
            level={level}
            heat={timerActive ? (urgent ? 1 : 0.35) : 0}
            entry="pop"
          />
          <span className="timer-digits" key={urgent ? timerSeconds : 'calm'} role="timer">
            {timerSeconds}
          </span>
          <span
            className="timer-digits is-wet"
            key={urgent ? `wet-${timerSeconds}` : 'calm-wet'}
            style={{ '--water': `${waterline(level)}%` } as CSSProperties}
            aria-hidden="true"
          >
            {timerSeconds}
          </span>
        </div>
        {timerActive ? (
          <Button variant="outline" size="lg" onClick={onStopTimer}>
            <Square />
            Остановить
          </Button>
        ) : (
          <Button size="lg" data-nav="next" onClick={onStartTimer} disabled={timerSeconds === 0}>
            {timerSeconds > 0 && <Play />}
            {timerSeconds === 0 ? 'Время вышло' : timerSeconds < timerTotal ? 'Продолжить' : 'Запустить время'}
          </Button>
        )}
      </aside>

      {isCrowd(players.length) ? (
        <Roster players={players} activePlayerId={activePlayerId} onPlayerSelect={onPlayerSelect} label="Кто отвечает">
          <p className="roster-who">{answering ? <>Отвечает <b>{answering.name}</b></> : 'Кто отвечает? Нажмите на\u00a0имя'}</p>
          <Button
            variant="minus"
            size="lg"
            disabled={!answering}
            onClick={() => answering && onDeductPoints(answering.id, pointValue)}
            aria-label={`Снять ${pointValue}`}
          >
            <Minus />
            {pointValue}
          </Button>
          <Button
            variant="plus"
            size="lg"
            data-main
            disabled={!answering}
            onClick={event => answering && award(event, answering.id)}
            aria-label={`Начислить ${pointValue}`}
          >
            <Plus />
            {pointValue}
          </Button>
        </Roster>
      ) : (
        <section className={`scoring ${players.length > 6 ? 'is-crowded' : ''}`} data-nav-row aria-label="Начислить очки">
          {players.map(player => {
            const active = player.id === activePlayerId;
            return (
              <div key={player.id} className={`scorer ${active ? 'is-active' : ''}`}>
                <button
                  type="button"
                  className="scorer-who"
                  aria-pressed={active}
                  onClick={() => onPlayerSelect(player.id)}
                >
                  <span className="player-name">{player.name}</span>
                  <RollingNumber value={player.score} className="scorer-score" />
                </button>
                <div className="scorer-actions">
                  <Button
                    variant="minus"
                    onClick={() => onDeductPoints(player.id, pointValue)}
                    aria-label={`Снять ${pointValue} у игрока ${player.name}`}
                  >
                    <Minus />
                    {pointValue}
                  </Button>
                  <Button
                    variant="plus"
                    onClick={event => award(event, player.id)}
                    aria-label={`Начислить ${pointValue} игроку ${player.name}`}
                  >
                    <Plus />
                    {pointValue}
                  </Button>
                </div>
              </div>
            );
          })}
        </section>
      )}
    </main>
  );
}
