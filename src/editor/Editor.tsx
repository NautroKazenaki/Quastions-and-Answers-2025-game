import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { Play, Save, Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import ConfirmDialog from '@/components/ConfirmDialog';
import RollingNumber from '@/components/RollingNumber';
import Stage from '@/components/Stage';
import { boardFinish, SUPER_FINISHES, VALUE_MATERIALS, type World } from '@/stage/palette';
import { getPointsForRound } from '@/types/game';
import { ApiError, deleteQuiz, loadForEdit, saveQuiz, type SavedQuiz } from '@/quiz/api';
import { forget, loadDraft, newKey, ownQuizzes, remember, saveDraft, type Draft } from '@/quiz/library';
import { emptyQuiz, hasAnswer, isFilled, LIMITS, type Quiz, type QuizQuestion } from '@/quiz/schema';
import { fitSize, HEADER_FIELD } from '@/lib/fitSize';
import { plural } from '@/lib/utils';
import AutoText from './AutoText';
import { ballId, topicBallId } from './balls';
import BoardEditor from './BoardEditor';
import { loadHints, saveHints, type HintSettings, type Screen } from './hintSteps';
import Hints, { HintSwitch } from './Hints';
import QuestionEditor from './QuestionEditor';
import SettingsEditor from './SettingsEditor';
import ShareDialog from './ShareDialog';
import SuperEditor from './SuperEditor';
import './editor.css';

type Tab = 0 | 1 | 'super' | 'rules';
const TABS: Tab[] = [0, 1, 'super', 'rules'];
const WORLD: Record<Tab, World> = { 0: 'ruby', 1: 'emerald', super: 'frost', rules: 'mandarin' };

const INTRO = {
  0: 'Назовите темы, нажмите на лунку и напишите вопрос. Пустые темы и лунки в игру не попадут.',
  1: 'Во втором раунде вопросы стоят вдвое дороже. Он необязателен: можно оставить пустым.',
  super: 'Игроки по очереди срезают темы, а на последнюю делают ставки. Супер-игра необязательна.',
};

/** Открытый вопрос: ряд и колонка на доске или номер темы супер-игры. */
type Open = { row: number; column: number } | null;

const count = (questions: QuizQuestion[]) => questions.filter(isFilled).length;

const replace = <T,>(list: T[], index: number, change: (item: T) => T) =>
  list.map((item, i) => (i === index ? change(item) : item));

function changeRound(quiz: Quiz, round: 0 | 1, row: number, change: (theme: Quiz['rounds'][0][0]) => Quiz['rounds'][0][0]): Quiz {
  const rounds: Quiz['rounds'] = [quiz.rounds[0], quiz.rounds[1]];
  rounds[round] = replace(rounds[round], row, change);
  return { ...quiz, rounds };
}

function whatIsMissing(quiz: Quiz): string {
  const board = quiz.rounds.flat().flatMap(theme => theme.questions);
  if (count(board) === 0) return 'Играть пока нельзя: в первом и втором раунде нет ни одного вопроса.';
  const silent = [...board, ...quiz.superGame].filter(q => isFilled(q) && !hasAnswer(q)).length;
  return silent > 0 ? `Без ответа: ${plural(silent, 'вопрос', 'вопроса', 'вопросов')}. Ищите оранжевую точку на шаре.` : '';
}

export default function Editor() {
  const [{ key, isNew }] = useState(() => {
    const given = location.hash.slice(1);
    return /^[\w-]{22}$/.test(given) ? { key: given, isNew: false } : { key: newKey(), isNew: true };
  });
  const [draft, setDraft] = useState<Draft>(
    () => loadDraft(key) ?? { quiz: emptyQuiz(new Date().getFullYear()), etag: null, dirty: false },
  );
  const [id, setId] = useState(() => ownQuizzes().find(q => q.key === key)?.id);
  const [newer, setNewer] = useState<SavedQuiz | null>(null);
  const [tab, setTab] = useState<Tab>(0);
  const [open, setOpen] = useState<Open>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [sharing, setSharing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [hints, setHints] = useState(loadHints);
  const [hasOthers] = useState(() => isNew && ownQuizzes().length > 0);
  const { quiz } = draft;

  const changeHints = (settings: HintSettings) => {
    saveHints(settings);
    setHints(settings);
  };
  const hintSwitch = <HintSwitch settings={hints} onChange={changeHints} />;

  const accept = useCallback((saved: SavedQuiz) => {
    setId(saved.id);
    setDraft({ quiz: saved.quiz, etag: saved.etag, dirty: false });
    setNewer(null);
  }, []);

  useEffect(() => {
    history.replaceState(null, '', `/edit#${key}`);
    const reload = () => location.reload();
    addEventListener('hashchange', reload);
    return () => removeEventListener('hashchange', reload);
  }, [key]);

  // Черновик мог устареть, если квиз правили на другом устройстве
  useEffect(() => {
    if (isNew) return;
    let active = true;
    loadForEdit(key).then(
      saved => {
        if (!active) return;
        const local = loadDraft(key);
        if (!local?.dirty || local.etag === saved.etag) {
          if (!local?.dirty) accept(saved);
          else setId(saved.id);
        } else {
          setNewer(saved);
        }
      },
      (reason: ApiError) => {
        if (!active) return;
        if (reason.status === 404) setDraft(d => ({ ...d, etag: null }));
        else if (!loadDraft(key)) setError(reason.message);
      },
    );
    return () => {
      active = false;
    };
  }, [key, isNew, accept]);

  useEffect(() => {
    document.title = `${quiz.title || 'Новый квиз'} ${quiz.year}`;
    // Нетронутый пустой квиз не засоряет список
    if (!draft.dirty && !draft.etag) return;
    saveDraft(key, draft);
    remember({ key, id, title: quiz.title, year: quiz.year, changedAt: Date.now() });
  }, [key, id, draft, quiz]);

  const update = (change: (quiz: Quiz) => Quiz) => setDraft(d => ({ ...d, quiz: change(d.quiz), dirty: true }));

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      const saved = await saveQuiz(key, quiz, draft.etag);
      setId(saved.id);
      // Пока сохраняли, автор мог написать ещё пару слов
      setDraft(d => ({ quiz: d.quiz, etag: saved.etag, dirty: d.quiz !== quiz }));
      setSharing(true);
    } catch (reason) {
      const { status, message } = reason as ApiError;
      if (status === 409) await loadForEdit(key).then(setNewer, () => setError(message));
      else setError(message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    try {
      if (draft.etag) await deleteQuiz(key);
      forget(key);
      location.href = ownQuizzes().length > 0 ? '/my' : '/';
    } catch (reason) {
      setDeleting(false);
      setError((reason as Error).message);
    }
  };

  const screen: Screen = tab === 'rules' ? 'rules' : tab === 'super' ? (open ? 'topic' : 'super') : open ? 'question' : 'board';
  let scene;
  if (open && (tab === 0 || tab === 1)) {
    const { row, column } = open;
    const round = tab;
    const theme = quiz.rounds[round][row];
    const values = getPointsForRound(round + 1);
    const { tint, ink } = boardFinish(round + 1, row, column);
    scene = (
      <QuestionEditor
        key={`${round}-${row}-${column}`}
        quizKey={key}
        ballId={ballId(round, row, column)}
        ball={{ material: VALUE_MATERIALS[column], tint, ink, label: String(values[column]) }}
        heading={
          <>
            <p className="question-theme">{theme.name || `Тема ${row + 1}`}</p>
            <p className="question-value">{values[column]} очков</p>
          </>
        }
        extra={hintSwitch}
        question={theme.questions[column]}
        siblings={theme.questions.map((q, i) => ({
          title: String(values[i]),
          note: q.text || (q.image ? 'Картинка' : 'Пусто'),
        }))}
        index={column}
        onChange={patch =>
          update(q => changeRound(q, round, row, t => ({ ...t, questions: replace(t.questions, column, old => ({ ...old, ...patch })) })))
        }
        onGo={next => setOpen({ row, column: next })}
        onSwap={next => {
          update(q =>
            changeRound(q, round, row, t => {
              const questions = [...t.questions];
              [questions[column], questions[next]] = [questions[next], questions[column]];
              return { ...t, questions };
            }),
          );
          setOpen({ row, column: next });
        }}
        onClose={() => setOpen(null)}
      />
    );
  } else if (open && tab === 'super') {
    const { column } = open;
    const topic = quiz.superGame[column];
    const patchTopic = (patch: Partial<typeof topic>) =>
      update(q => ({ ...q, superGame: replace(q.superGame, column, old => ({ ...old, ...patch })) }));
    scene = (
      <QuestionEditor
        key={`super-${column}`}
        quizKey={key}
        ballId={topicBallId(column)}
        ball={SUPER_FINISHES[column]}
        heading={
          <AutoText
            hint="topic-name"
            className="question-theme ed-topic-name"
            value={topic.name}
            onChange={name => patchTopic({ name })}
            label="Название темы"
            placeholder={`Название темы ${column + 1}`}
            max={LIMITS.topic}
          />
        }
        extra={hintSwitch}
        question={topic}
        siblings={quiz.superGame.map((t, i) => ({
          title: t.name || `Тема ${i + 1}`,
          note: t.text || (t.image ? 'Картинка' : 'Пусто'),
        }))}
        index={column}
        onChange={patchTopic}
        onGo={next => setOpen({ row: 0, column: next })}
        onClose={() => setOpen(null)}
      />
    );
  } else {
    const cards: Record<Tab, { name: string; value: number }> = {
      0: { name: 'Раунд 1', value: count(quiz.rounds[0].flatMap(t => t.questions)) },
      1: { name: 'Раунд 2', value: count(quiz.rounds[1].flatMap(t => t.questions)) },
      super: { name: 'Супер-игра', value: count(quiz.superGame) },
      rules: { name: 'Игроки и правила', value: quiz.players.length },
    };
    scene = (
      <main className="table is-editing">
        <header className="ed-head">
          <AutoText
            hint="title"
            className="ed-title"
            style={{ '--size': fitSize(quiz.title, HEADER_FIELD) } as CSSProperties}
            value={quiz.title}
            onChange={title => update(q => ({ ...q, title }))}
            label="Название квиза"
            placeholder="Название квиза"
            max={LIMITS.title}
          />
          <YearField year={quiz.year} onChange={year => update(q => ({ ...q, year }))} />
          <p className={`ed-status ${error ? 'is-error' : ''}`} role="status">
            {error || (draft.dirty ? 'Черновик' : draft.etag ? 'Сохранено' : '')}
          </p>
          {hintSwitch}
          <a className="btn btn-ghost" href="/my" data-hint="mine" data-tip="Все квизы, которые вы собирали в этом браузере">
            Мои квизы
          </a>
          <a
            className="btn btn-outline"
            href={`/try#${key}`}
            target="_blank"
            rel="noreferrer"
            data-hint="try"
            data-tip="Посмотреть квиз в игре. Ничего не сохранится и не испортится"
          >
            <Play />
            Проверить
          </a>
          {draft.etag && !draft.dirty ? (
            <Button onClick={() => setSharing(true)} data-hint="save" data-tip="Показать ссылки на квиз">
              <Share2 />
              Поделиться
            </Button>
          ) : (
            <Button
              onClick={() => void save()}
              disabled={saving || !draft.dirty}
              data-hint="save"
              data-tip="Сохранить квиз на сайте и получить ссылку"
            >
              <Save />
              {saving ? 'Сохраняем' : 'Сохранить'}
            </Button>
          )}
          {newer && (
            <div className="ed-newer" role="alert">
              <p>На сервере есть версия новее: квиз правили на другом устройстве.</p>
              <Button onClick={() => accept(newer)}>Взять новую</Button>
              <Button
                variant="outline"
                onClick={() => {
                  setDraft(d => ({ ...d, etag: newer.etag }));
                  setId(newer.id);
                  setNewer(null);
                }}
              >
                Оставить мою
              </Button>
            </div>
          )}
          {!newer && !hints.on && tab !== 'rules' && cards[tab].value === 0 && <p className="ed-hint">{INTRO[tab]}</p>}
        </header>

        {tab === 'super' ? (
          <SuperEditor topics={quiz.superGame} onOpen={column => setOpen({ row: 0, column })} />
        ) : tab === 'rules' ? (
          <SettingsEditor
            quiz={quiz}
            onChange={patch => update(q => ({ ...q, ...patch }))}
            onDelete={() => setDeleting(true)}
          />
        ) : (
          <BoardEditor
            key={tab}
            round={tab}
            themes={quiz.rounds[tab]}
            onRename={(row, name) => update(q => changeRound(q, tab, row, theme => ({ ...theme, name })))}
            onOpen={(row, column) => setOpen({ row, column })}
          />
        )}

        <nav
          className="players ed-tabs"
          aria-label="Разделы квиза"
          style={{ '--count': TABS.length, '--active': TABS.indexOf(tab) } as CSSProperties}
        >
          <span className="players-plate is-on" aria-hidden="true" />
          {TABS.map(name => (
            <button
              key={name}
              type="button"
              className={`player ${name === tab ? 'is-active' : ''}`}
              aria-current={name === tab}
              data-hint={{ 0: 'round1', 1: 'round2', super: 'super', rules: 'players' }[name]}
              onClick={() => setTab(name)}
            >
              <span className="player-name">{cards[name].name}</span>
              <RollingNumber value={cards[name].value} className="player-score" />
            </button>
          ))}
        </nav>
      </main>
    );
  }

  return (
    <>
      <Stage world={WORLD[tab]} calm={open ? 0.72 : 0.5} />
      {scene}
      {hints.on && (
        <Hints
          context={{
            screen: sharing || deleting || newer ? null : screen,
            round: tab === 1 ? 2 : 1,
            quiz,
            saved: draft.etag !== null && !draft.dirty,
            hasOthers: hasOthers && !draft.dirty,
          }}
          settings={hints}
          onChange={changeHints}
        />
      )}
      <ShareDialog
        open={sharing}
        playUrl={`${location.origin}/q/${id}`}
        editUrl={`${location.origin}/edit#${key}`}
        warning={whatIsMissing(quiz)}
        onClose={() => setSharing(false)}
      />
      <ConfirmDialog
        open={deleting}
        title="Удалить квиз?"
        note="Вопросы и картинки сотрутся, а ссылка для игры перестанет открываться."
        cancel="Оставить"
        confirm="Удалить"
        onConfirm={() => void remove()}
        onCancel={() => setDeleting(false)}
      />
    </>
  );
}

/** Год можно стереть и набрать заново, поэтому неполное число держим у себя. */
function YearField({ year, onChange }: { year: number; onChange: (year: number) => void }) {
  const [text, setText] = useState<string | null>(null);
  return (
    <input
      className="ed-year"
      inputMode="numeric"
      maxLength={4}
      value={text ?? year}
      aria-label="Год на обложке"
      onChange={event => {
        const next = event.target.value.replace(/\D/g, '');
        const value = Number(next);
        const valid = value >= LIMITS.minYear && value <= LIMITS.maxYear;
        setText(valid ? null : next);
        if (valid) onChange(value);
      }}
      onBlur={() => setText(null)}
    />
  );
}
