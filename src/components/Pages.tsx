import { useEffect, useState, type ReactNode } from 'react';
import { ArrowRight, Plus } from 'lucide-react';
import Game from '@/components/Game';
import Stage from '@/components/Stage';
import { toGame, type GameQuiz } from '@/quiz/game';
import { ApiError, loadForPlay } from '@/quiz/api';
import { findOwn, isOwnImage, loadDraft, ownQuizzes } from '@/quiz/library';
import { cleanQuiz, type Quiz } from '@/quiz/schema';
import { typo } from '@/lib/utils';

/** Экран на пару слов: загрузка, ошибка, пустой квиз. */
function Notice({ title, note, children }: { title: string; note?: string; children?: ReactNode }) {
  return (
    <>
      <Stage world="ruby" calm={0.3} />
      <main className="interlude">
        <h1 className="interlude-title">{title}</h1>
        {note && <p className="interlude-note">{typo(note)}</p>}
        {children}
      </main>
    </>
  );
}

function Play({ quiz, editUrl }: { quiz: GameQuiz; editUrl?: string }) {
  useEffect(() => {
    document.title = `${quiz.title} ${quiz.year}`;
  }, [quiz]);

  if (quiz.themes.length === 0) {
    return (
      <Notice title="Вопросов пока нет" note="Играть можно, когда готов хотя бы один вопрос в первом или втором раунде.">
        {editUrl && <a className="btn btn-solid btn-xl" href={editUrl}>К вопросам</a>}
      </Notice>
    );
  }
  return <Game quiz={quiz} editUrl={editUrl} />;
}

/** Последняя загруженная версия: выручит, если на вечеринке пропадёт интернет. */
const cacheName = (id: string) => `quiz-cache:${id}`;

function readCache(id: string): Quiz | null {
  try {
    return cleanQuiz(JSON.parse(localStorage.getItem(cacheName(id)) ?? ''), isOwnImage);
  } catch {
    return null;
  }
}

export function PlayPage({ id }: { id: string }) {
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [error, setError] = useState<ApiError | null>(null);

  useEffect(() => {
    let active = true;
    loadForPlay(id).then(
      saved => {
        if (!active) return;
        localStorage.setItem(cacheName(id), JSON.stringify(saved.quiz));
        setQuiz(saved.quiz);
      },
      (reason: ApiError) => {
        if (!active) return;
        const cached = reason.status === 404 ? null : readCache(id);
        if (cached) setQuiz(cached);
        else setError(reason);
      },
    );
    return () => {
      active = false;
    };
  }, [id]);

  if (error) {
    return error.status === 404 ? (
      <Notice title="Такого квиза нет" note="Проверьте, что ссылка скопирована целиком. Или квиз удалил его автор.">
        <a className="btn btn-solid btn-xl" href="/edit">Собрать свой</a>
      </Notice>
    ) : (
      <Notice title="Не получилось открыть" note={error.message}>
        <button type="button" className="btn btn-solid btn-xl" onClick={() => location.reload()}>Попробовать ещё раз</button>
      </Notice>
    );
  }
  if (!quiz) return <Notice title="Открываем квиз" />;

  const own = findOwn(id);
  return <Play quiz={toGame(quiz, `quiz-state:${id}`)} editUrl={own && `/edit#${own.key}`} />;
}

const TRY_STATE = 'quiz-state:try';

/** Проба прямо из черновика, сервер не нужен. Каждый раз с начала. */
export function TryPage({ quizKey }: { quizKey: string }) {
  const [draft] = useState(() => {
    localStorage.removeItem(TRY_STATE);
    return loadDraft(quizKey);
  });
  const [game] = useState(() => draft && toGame(draft.quiz, TRY_STATE));
  if (!game) {
    return (
      <Notice title="Черновика нет" note="Он хранится только в том браузере, где собирали квиз.">
        <a className="btn btn-solid btn-xl" href="/my">Мои квизы</a>
      </Notice>
    );
  }
  return <Play quiz={game} editUrl={`/edit#${quizKey}`} />;
}

const dateOf = (time: number) =>
  new Date(time).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });

export function MyQuizzes() {
  const [quizzes] = useState(ownQuizzes);
  useEffect(() => {
    document.title = 'Мои квизы';
  }, []);

  return (
    <>
      <Stage world="ruby" calm={0.45} />
      <main className="mine">
        <header className="table-head">
          <h1 className="mine-title">Мои квизы</h1>
          <a className="btn btn-solid btn-lg mine-new" href="/edit"><Plus />Новый квиз</a>
        </header>
        <p className="mine-note">
          {typo('Список хранится в этом браузере. На другом устройстве откройте квиз по ссылке для правок.')}
        </p>
        <ul className="mine-list">
          {quizzes.map(quiz => (
            <li key={quiz.key} className="mine-item">
              <a className="mine-name" href={`/edit#${quiz.key}`}>
                {typo(quiz.title || 'Без названия')} {quiz.year}
              </a>
              <span className="mine-date">
                {quiz.id ? `Правки от ${dateOf(quiz.changedAt)}` : 'Черновик, ещё не сохранён'}
              </span>
              <a className="btn btn-outline" href={quiz.id ? `/q/${quiz.id}` : `/try#${quiz.key}`}>
                Играть<ArrowRight />
              </a>
            </li>
          ))}
        </ul>
        <a className="mine-home" href="/">Викторина 2025</a>
      </main>
    </>
  );
}
