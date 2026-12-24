import { Plus, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LIMITS, TIMER_OPTIONS, type Quiz } from '@/quiz/schema';

interface SettingsEditorProps {
  quiz: Quiz;
  onChange: (patch: Partial<Quiz>) => void;
  onDelete: () => void;
}

interface ChoiceProps {
  legend: string;
  name: string;
  options: number[];
  value: number;
  onPick: (value: number) => void;
  hint: string;
}

function Choice({ legend, name, options, value, onPick, hint }: ChoiceProps) {
  return (
    <fieldset className="choice" data-hint={hint}>
      <legend>{legend}</legend>
      <div className="choice-row">
        {options.map(option => (
          <label key={option} className={option === value ? 'is-picked' : ''}>
            <input type="radio" name={name} checked={option === value} onChange={() => onPick(option)} />
            {option}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export default function SettingsEditor({ quiz, onChange, onDelete }: SettingsEditorProps) {
  const { players } = quiz;
  return (
    <section className="rules" aria-label="Игроки и правила">
      <div className="rules-players">
        <h2 className="rules-title">Кто играет</h2>
        <ol className="names" data-hint="names">
          {players.map((name, i) => (
            <li key={i}>
              <input
                className="names-input"
                value={name}
                maxLength={LIMITS.player}
                placeholder={`Игрок ${i + 1}`}
                aria-label={`Имя игрока ${i + 1}`}
                onChange={event => onChange({ players: players.map((p, j) => (j === i ? event.target.value : p)) })}
              />
              {players.length > LIMITS.minPlayers && (
                <button
                  type="button"
                  className="names-remove"
                  data-tip="Убрать игрока"
                  aria-label={`Убрать: ${name || `Игрок ${i + 1}`}`}
                  onClick={() => onChange({ players: players.filter((_, j) => j !== i) })}
                >
                  <X />
                </button>
              )}
            </li>
          ))}
        </ol>
        {players.length < LIMITS.maxPlayers && (
          <Button size="lg" onClick={() => onChange({ players: [...players, ''] })}>
            <Plus />
            Добавить игрока
          </Button>
        )}
      </div>
      <div className="rules-side">
        <Choice
          legend="Секунд на ответ"
          name="seconds"
          hint="seconds"
          options={TIMER_OPTIONS}
          value={quiz.seconds}
          onPick={seconds => onChange({ seconds })}
        />
        <Choice
          legend="Котов в мешке за раунд"
          name="cats"
          hint="cats"
          options={Array.from({ length: LIMITS.maxCats + 1 }, (_, i) => i)}
          value={quiz.cats}
          onPick={cats => onChange({ cats })}
        />
        <p className="rules-note">
          Кот прячется под случайным шаром. Кому он выпал, тот отдаёт вопрос другому игроку.
        </p>
        <Button variant="ghost" onClick={onDelete} className="rules-delete" data-tip="Сотрёт квиз и все его картинки">
          <Trash2 />
          Удалить квиз
        </Button>
      </div>
    </section>
  );
}
