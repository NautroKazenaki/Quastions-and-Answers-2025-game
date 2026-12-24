import type { MouseEvent } from 'react';
import { Check, X } from 'lucide-react';
import type { Player, SuperGameTheme } from '@/types/game';
import { Button } from '@/components/ui/button';
import QuestionBody from '@/components/QuestionBody';
import Roster from '@/components/Roster';
import SuperBall from '@/components/SuperBall';
import { useQueue } from '@/hooks/useQueue';
import { isCrowd } from '@/lib/crowd';
import { stage } from '@/stage/stage';

interface FinalAnswersProps {
  selectedTheme: SuperGameTheme;
  themeIndex: number;
  players: Player[];
  bets: Record<number, number>;
  answers: Record<number, boolean | null>;
  onMarkAnswer: (playerId: number, correct: boolean) => void;
  onComplete: () => void;
}

export default function FinalAnswers({
  selectedTheme,
  themeIndex,
  players,
  bets,
  answers,
  onMarkAnswer,
  onComplete,
}: FinalAnswersProps) {
  const eligiblePlayers = players.filter(p => p.score > 0);
  const allAnswersMarked = eligiblePlayers.every(
    p => answers[p.id] !== null && answers[p.id] !== undefined
  );
  const { current, choose, advance } = useQueue(eligiblePlayers, p => typeof answers[p.id] === 'boolean');

  const markCorrect = (event: MouseEvent<HTMLButtonElement>, playerId: number) => {
    const rect = event.currentTarget.getBoundingClientRect();
    stage.burst(rect.left + rect.width / 2, rect.top, 90);
    onMarkAnswer(playerId, true);
  };

  return (
    <main className={`question is-final ${isCrowd(eligiblePlayers.length) ? 'is-full' : ''}`}>
      <header className="question-head">
        <p className="question-theme">Супер-игра</p>
      </header>

      <QuestionBody
        text={selectedTheme.question}
        media={selectedTheme.media}
        answer={selectedTheme.answer}
      />

      <SuperBall theme={selectedTheme} index={themeIndex}>
        {allAnswersMarked && <Button size="xl" onClick={onComplete} data-nav="next">Подвести итоги</Button>}
      </SuperBall>

      {isCrowd(eligiblePlayers.length) ? (
        <Roster
          players={eligiblePlayers}
          activePlayerId={current?.id ?? null}
          onPlayerSelect={choose}
          label="Ответы игроков"
          mark={player => {
            const bet = bets[player.id];
            const answer = answers[player.id];
            if (typeof answer !== 'boolean') return { value: `${bet}`, label: `ставка ${bet}` };
            const value = `${answer ? '+' : '−'}${bet}`;
            return { value, label: value, tone: answer ? 'right' : 'wrong' };
          }}
        >
          {current ? (
            <>
              <p className="roster-who"><b>{current.name}</b>, ставка {bets[current.id]}</p>
              <Button
                variant="minus"
                size="lg"
                onClick={() => {
                  onMarkAnswer(current.id, false);
                  advance();
                }}
                aria-label={`${current.name}: неверно`}
              >
                <X />
                Мимо
              </Button>
              <Button
                variant="plus"
                size="lg"
                data-main
                data-nav="near"
                onClick={event => {
                  markCorrect(event, current.id);
                  advance();
                }}
                aria-label={`${current.name}: верно`}
              >
                <Check />
                Верно
              </Button>
            </>
          ) : (
            <p className="roster-who">Все ответы отмечены. Чтобы исправить, нажмите на&nbsp;имя.</p>
          )}
        </Roster>
      ) : (
        <section className={`scoring ${eligiblePlayers.length > 6 ? 'is-crowded' : ''}`} data-nav-row aria-label="Ответы игроков">
          {eligiblePlayers.map(player => {
            const answer = answers[player.id];
            const bet = bets[player.id];
            const hasAnswered = answer !== null && answer !== undefined;

            return (
              <div
                key={player.id}
                className={`scorer ${hasAnswered ? (answer ? 'is-right' : 'is-wrong') : ''}`}
              >
                <div className="scorer-who">
                  <span className="player-name">{player.name}</span>
                  <span className="scorer-bet">
                    {hasAnswered ? `${answer ? '+' : '−'}${bet}` : `ставка ${bet}`}
                  </span>
                </div>
                {hasAnswered ? (
                  <p className="scorer-result">
                    станет {answer ? player.score + bet : player.score - bet}
                  </p>
                ) : (
                  <div className="scorer-actions">
                    <Button
                      variant="minus"
                      onClick={() => onMarkAnswer(player.id, false)}
                      aria-label={`${player.name}: неверно`}
                    >
                      <X />
                      Мимо
                    </Button>
                    <Button
                      variant="plus"
                      data-nav="near"
                      onClick={event => markCorrect(event, player.id)}
                      aria-label={`${player.name}: верно`}
                    >
                      <Check />
                      Верно
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </section>
      )}
    </main>
  );
}
