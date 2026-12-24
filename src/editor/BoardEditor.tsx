import type { CSSProperties } from 'react';
import { Plus } from 'lucide-react';
import Ornament from '@/components/Ornament';
import { boardFinish, VALUE_MATERIALS } from '@/stage/palette';
import { stage } from '@/stage/stage';
import { getPointsForRound } from '@/types/game';
import { hasAnswer, isFilled, LIMITS, type QuizTheme } from '@/quiz/schema';
import { fitSize, THEME } from '@/lib/fitSize';
import AutoText from './AutoText';
import { ballId } from './balls';

interface BoardEditorProps {
  round: 0 | 1;
  themes: QuizTheme[];
  onRename: (row: number, name: string) => void;
  onOpen: (row: number, column: number) => void;
}

/** Та же доска, что и в игре: написали вопрос, и в лунку лёг шар. */
export default function BoardEditor({ round, themes, onRename, onOpen }: BoardEditorProps) {
  const values = getPointsForRound(round + 1);
  return (
    <section className="board" aria-label={`Раунд ${round + 1}`}>
      {themes.map((theme, row) => (
        <div className="board-row" key={row} style={{ '--row': row } as CSSProperties}>
          <AutoText
            hint={row === 0 ? 'theme' : undefined}
            className="board-theme"
            style={{ '--size': fitSize(theme.name, THEME) } as CSSProperties}
            value={theme.name}
            onChange={name => onRename(row, name)}
            label={`Название темы ${row + 1}`}
            placeholder={`Тема ${row + 1}`}
            max={LIMITS.theme}
          />
          {theme.questions.map((question, column) => {
            const id = ballId(round, row, column);
            const filled = isFilled(question);
            const silent = filled && !hasAnswer(question);
            const { tint, ink } = boardFinish(round + 1, row, column);
            return (
              <button
                key={column}
                type="button"
                className={`pit ${filled ? '' : 'is-empty'} ${silent ? 'is-silent' : ''}`}
                aria-label={`${theme.name || `Тема ${row + 1}`}, ${values[column]}: ${
                  filled ? (silent ? 'нет ответа' : 'готов') : 'написать вопрос'
                }`}
                data-hint={[row + column === 0 && 'pit', filled && 'filled'].filter(Boolean).join(' ') || undefined}
                data-tip={
                  silent ? 'Точка значит, что нет ответа. Нажмите и допишите' : filled ? 'Нажмите, чтобы изменить' : 'Написать вопрос'
                }
                onClick={() => onOpen(row, column)}
                onPointerEnter={() => stage.hover(id, true)}
                onPointerLeave={() => stage.hover(id, false)}
              >
                {filled ? (
                  <Ornament
                    id={id}
                    material={VALUE_MATERIALS[column]}
                    tint={tint}
                    ink={ink}
                    label={String(values[column])}
                    entry="pop"
                    delay={0.02 * (row + column)}
                  />
                ) : (
                  <span className="pit-add">
                    <Plus />
                    {values[column]}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      ))}
    </section>
  );
}
