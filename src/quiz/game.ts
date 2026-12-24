import type { Answer, GameState, MediaContent, Player, QuestionData, QuestionsData, SuperGameTheme, Theme } from '@/types/game';
import questionsData from '@/data/questions.json';
import { hasAnswer, isFilled, type Quiz, type QuizQuestion } from './schema';

/** Квиз в том виде, в каком его играют: и встроенный, и собранный в редакторе. */
export interface GameQuiz {
  storageKey: string;
  title: string;
  year: number;
  players: string[];
  /** Пропущенный вопрос лежит как null, на доске это пустая лунка. */
  themes: { name: string; round: number; questions: (QuestionData | null)[] }[];
  superGame: SuperGameTheme[];
  seconds: number;
  cats: number;
}

const builtIn = questionsData as QuestionsData;

export const defaultQuiz: GameQuiz = {
  storageKey: 'new-year-quiz-state',
  title: 'Новогодняя викторина',
  year: 2025,
  players: ['Даша', 'Настя', 'Ира', 'Артём', 'Максим'],
  themes: builtIn.themes,
  superGame: builtIn.superGame.themes,
  seconds: 15,
  cats: 2,
};

const picture = (src: string): MediaContent | undefined => (src ? { type: 'image', src } : undefined);

const toQuestion = (q: QuizQuestion): QuestionData => ({
  text: q.text.trim(),
  media: picture(q.image),
  answer: { text: hasAnswer(q) ? q.answer.trim() : 'Ответ не записан', media: picture(q.answerImage) },
});

/** Пустые темы и вопросы отбрасываем, безымянным даём имена. */
export function toGame(quiz: Quiz, storageKey: string): GameQuiz {
  const names = new Set<string>();
  // Темы супер-игры различаются по названию, поэтому повторы нумеруем
  const unique = (name: string) => {
    let result = name;
    for (let n = 2; names.has(result); n++) result = `${name} ${n}`;
    names.add(result);
    return result;
  };
  return {
    storageKey,
    title: quiz.title.trim() || 'Наша викторина',
    year: quiz.year,
    players: quiz.players.map((name, i) => name.trim() || `Игрок ${i + 1}`),
    themes: quiz.rounds.flatMap((themes, round) =>
      themes
        .filter(theme => theme.questions.some(isFilled))
        .map((theme, i) => ({
          name: theme.name.trim() || `Тема ${i + 1}`,
          round: round + 1,
          questions: theme.questions.map(q => (isFilled(q) ? toQuestion(q) : null)),
        })),
    ),
    superGame: quiz.superGame.filter(isFilled).map((topic, i) => {
      const { text, media, answer } = toQuestion(topic);
      return { name: unique(topic.name.trim() || `Тема ${i + 1}`), question: text, media, answer };
    }),
    seconds: quiz.seconds,
    cats: quiz.cats,
  };
}

const toPlayers = (quiz: GameQuiz): Player[] => quiz.players.map((name, i) => ({ id: i + 1, name, score: 0 }));

const toThemes = (quiz: GameQuiz): Theme[] =>
  quiz.themes.map((theme, themeIndex) => ({
    name: theme.name,
    round: theme.round,
    questions: theme.questions.map((data, index) => ({
      id: `${themeIndex}-${index}`,
      text: data?.text ?? '',
      answered: data === null,
      blank: data === null,
      isCatInBag: false,
      media: data?.media,
      answer: data?.answer ?? '',
    })),
  }));

function hideCats(themes: Theme[], round: number, count: number) {
  const questions = themes.filter(t => t.round === round).flatMap(t => t.questions).filter(q => !q.blank);
  // Не больше половины раунда, иначе кот перестаёт быть сюрпризом
  const cats = Math.min(count, Math.floor(questions.length / 2));
  questions.sort(() => Math.random() - 0.5).slice(0, cats).forEach(q => {
    q.isCatInBag = true;
  });
}

export function newGame(quiz: GameQuiz): GameState {
  const themes = toThemes(quiz);
  hideCats(themes, 1, quiz.cats);
  hideCats(themes, 2, quiz.cats);
  return {
    themes,
    players: toPlayers(quiz),
    activePlayerId: null,
    currentQuestion: null,
    timerSeconds: quiz.seconds,
    timerActive: false,
    currentRound: themes.some(t => t.round === 1) ? 1 : 2,
    superGameState: null,
    catInBagState: null,
  };
}

/** Есть ли что продолжать: тогда обложку не показываем. */
export const hasProgress = (state: GameState): boolean =>
  state.currentRound === 'super' ||
  state.activePlayerId !== null ||
  state.currentQuestion !== null ||
  state.catInBagState !== null ||
  state.players.some(p => p.score !== 0) ||
  state.themes.some(t => t.questions.some(q => q.answered && !q.blank));

/**
 * Продолжает сохранённую партию. Тексты берём свежие, поэтому опечатку можно
 * исправить посреди игры: счёт и сыгранные шары останутся на месте.
 */
export function loadGame(quiz: GameQuiz): GameState {
  const fresh = newGame(quiz);
  let saved: GameState;
  try {
    saved = JSON.parse(localStorage.getItem(quiz.storageKey) ?? '');
  } catch {
    return fresh;
  }
  if (!Array.isArray(saved?.themes) || !Array.isArray(saved.players) || !hasProgress(saved)) return fresh;

  const themes = toThemes(quiz).map((theme, i) => ({
    ...theme,
    questions: theme.questions.map((question, j) => {
      const before = saved.themes[i]?.questions[j];
      return before && !before.blank && !question.blank
        ? { ...question, answered: before.answered, isCatInBag: before.isCatInBag }
        : question;
    }),
  }));
  const players = toPlayers(quiz).map(p => ({ ...p, score: saved.players.find(s => s.id === p.id)?.score ?? 0 }));
  const { currentQuestion, catInBagState } = saved;
  const exists = (themeIndex?: number | null, index?: number | null) =>
    themes[themeIndex ?? -1]?.questions[index ?? -1]?.blank === false;

  // Автор мог убрать раунд, на котором остановились
  const currentRound =
    saved.currentRound === 'super' || themes.some(t => t.round === saved.currentRound)
      ? saved.currentRound
      : fresh.currentRound;

  return {
    ...saved,
    currentRound,
    themes,
    players,
    activePlayerId: players.some(p => p.id === saved.activePlayerId) ? saved.activePlayerId : null,
    currentQuestion: exists(currentQuestion?.themeIndex, currentQuestion?.questionIndex) ? currentQuestion : null,
    catInBagState: exists(catInBagState?.themeIndex, catInBagState?.questionIndex) ? catInBagState : null,
    timerSeconds: Math.min(saved.timerSeconds, quiz.seconds),
  };
}

export const answerOf = (answer: string | Answer): Answer => (typeof answer === 'string' ? { text: answer } : answer);
