import type { CSSProperties } from 'react';
import type { Theme } from '@/types/game';
import { getPointsForRound } from '@/types/game';
import { Button } from '@/components/ui/button';
import Ornament from '@/components/Ornament';
import { boardFinish, VALUE_MATERIALS } from '@/stage/palette';
import { stage } from '@/stage/stage';
import { fitSize, THEME } from '@/lib/fitSize';
import { typo } from '@/lib/utils';

interface GameBoardProps {
  themes: Theme[];
  currentRound: 1 | 2;
  /** Первый показ раунда: шары эффектно падают в ложементы. */
  fresh: boolean;
  onQuestionSelect: (themeIndex: number, questionIndex: number) => void;
  onStartSuperGame: () => void;
  onFinish: () => void;
  /** Все вопросы квиза сыграны. */
  complete: boolean;
  hasSuperGame: boolean;
  notice: string | null;
}

export default function GameBoard({
  themes,
  currentRound,
  fresh,
  onQuestionSelect,
  onStartSuperGame,
  onFinish,
  complete,
  hasSuperGame,
  notice,
}: GameBoardProps) {
  if (complete) {
    return (
      <section className="interlude">
        <h2 className="interlude-title">Все вопросы сыграны</h2>
        {hasSuperGame ? (
          <>
            <p className="interlude-note">Осталась супер-игра: одна тема, один вопрос и ставки.</p>
            <Button size="xl" onClick={onStartSuperGame} data-nav="next">
              Начать супер-игру
            </Button>
          </>
        ) : (
          <Button size="xl" onClick={onFinish} data-nav="next">
            Подвести итоги
          </Button>
        )}
        {notice && (
          <>
            <p className="notice" role="alert">{notice}</p>
            <Button variant="outline" size="lg" onClick={onFinish}>Подвести итоги</Button>
          </>
        )}
      </section>
    );
  }

  const rows = themes
    .map((theme, themeIndex) => ({ theme, themeIndex }))
    .filter(({ theme }) => theme.round === currentRound);
  const values = getPointsForRound(currentRound);

  return (
    <section className="board" data-rows={rows.length} aria-label={`Раунд ${currentRound}`}>
      {rows.map(({ theme, themeIndex }, rowIndex) => {
        const done = theme.questions.every(q => q.answered);
        return (
          <div className="board-row" key={themeIndex} style={{ '--row': rowIndex } as CSSProperties}>
            <h2
              className={`board-theme ${done ? 'is-done' : ''}`}
              style={{ '--size': fitSize(theme.name, THEME) } as CSSProperties}
            >
              {typo(theme.name)}
            </h2>
            {theme.questions.map((question, column) => {
              const { tint, ink } = boardFinish(currentRound, rowIndex, column);
              return (
                <button
                  key={question.id}
                  type="button"
                  className="pit"
                  data-nav="near"
                  disabled={question.answered}
                  aria-label={
                    question.blank
                      ? `${theme.name}, ${values[column]}: вопроса нет`
                      : question.answered
                      ? `${theme.name}, ${values[column]}: сыгран`
                      : `${theme.name}, ${values[column]} очков`
                  }
                  onClick={() => onQuestionSelect(themeIndex, column)}
                  onPointerEnter={() => stage.hover(question.id, true)}
                  onPointerLeave={() => stage.hover(question.id, false)}
                  onFocus={() => stage.hover(question.id, true)}
                  onBlur={() => stage.hover(question.id, false)}
                >
                  {!question.answered && (
                    <Ornament
                      id={question.id}
                      material={VALUE_MATERIALS[column]}
                      tint={tint}
                      ink={ink}
                      label={String(values[column])}
                      entry={fresh ? 'drop' : 'pop'}
                      delay={fresh ? 0.25 + (rows.length - 1 - rowIndex) * 0.16 + column * 0.07 : 0.02 * (rowIndex + column)}
                    />
                  )}
                </button>
              );
            })}
          </div>
        );
      })}
    </section>
  );
}
