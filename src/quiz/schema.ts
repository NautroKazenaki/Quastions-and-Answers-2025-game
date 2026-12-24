/**
 * Формат пользовательского квиза. Файл общий для браузера и сервера,
 * поэтому здесь нет ни React, ни путей через «@/».
 */

export interface QuizQuestion {
  text: string;
  image: string;
  answer: string;
  answerImage: string;
}

export interface QuizTheme {
  name: string;
  /** Всегда пять лунок. Пустые в игру не попадают. */
  questions: QuizQuestion[];
}

export interface SuperTopic extends QuizQuestion {
  name: string;
}

export interface Quiz {
  version: 1;
  title: string;
  year: number;
  players: string[];
  /** По четыре темы в раунде. Пустые в игру не попадают. */
  rounds: [QuizTheme[], QuizTheme[]];
  superGame: SuperTopic[];
  seconds: number;
  cats: number;
}

export const LIMITS = {
  title: 40,
  player: 12,
  theme: 34,
  topic: 40,
  question: 300,
  answer: 120,
  minPlayers: 2,
  maxPlayers: 20,
  themes: 4,
  questions: 5,
  topics: 6,
  minYear: 2000,
  maxYear: 2099,
  maxCats: 4,
} as const;

export const TIMER_OPTIONS = [10, 15, 20, 30, 45, 60];

const fill = <T>(count: number, make: (index: number) => T): T[] => Array.from({ length: count }, (_, i) => make(i));

export const emptyQuestion = (): QuizQuestion => ({ text: '', image: '', answer: '', answerImage: '' });
const emptyTheme = (): QuizTheme => ({ name: '', questions: fill(LIMITS.questions, emptyQuestion) });
const emptyTopic = (): SuperTopic => ({ name: '', ...emptyQuestion() });

export const emptyQuiz = (year: number): Quiz => ({
  version: 1,
  title: '',
  year,
  players: ['', '', ''],
  rounds: [fill(LIMITS.themes, emptyTheme), fill(LIMITS.themes, emptyTheme)],
  superGame: fill(LIMITS.topics, emptyTopic),
  seconds: 15,
  cats: 2,
});

export const isFilled = (q: QuizQuestion) => Boolean(q.text.trim() || q.image);
export const hasAnswer = (q: QuizQuestion) => Boolean(q.answer.trim() || q.answerImage);

export function quizImages(quiz: Quiz): Set<string> {
  const all = [...quiz.rounds.flat().flatMap(theme => theme.questions), ...quiz.superGame];
  return new Set(all.flatMap(q => [q.image, q.answerImage]).filter(Boolean));
}

/**
 * Приводит что угодно к правильному квизу: лишнее отбрасывает, длинное обрезает.
 * Через это проходят и данные с сервера, и черновик из браузера.
 */
export function cleanQuiz(input: unknown, isImage: (src: string) => boolean): Quiz | null {
  if (typeof input !== 'object' || input === null) return null;
  const raw = input as Record<string, unknown>;
  if (raw.version !== 1) return null;

  const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
  const record = (value: unknown) => (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>;
  const text = (value: unknown, max: number) => (typeof value === 'string' ? value.slice(0, max) : '');
  const image = (value: unknown) => (typeof value === 'string' && isImage(value) ? value : '');
  const whole = (value: unknown, min: number, max: number, fallback: number) =>
    typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : fallback;

  const question = (value: unknown): QuizQuestion => {
    const q = record(value);
    return {
      text: text(q.text, LIMITS.question),
      image: image(q.image),
      answer: text(q.answer, LIMITS.answer),
      answerImage: image(q.answerImage),
    };
  };
  const theme = (value: unknown): QuizTheme => {
    const t = record(value);
    const questions = list(t.questions);
    return { name: text(t.name, LIMITS.theme), questions: fill(LIMITS.questions, i => question(questions[i])) };
  };
  const round = (value: unknown) => {
    const themes = list(value);
    return fill(LIMITS.themes, i => theme(themes[i]));
  };

  const players = list(raw.players).slice(0, LIMITS.maxPlayers).map(name => text(name, LIMITS.player));
  while (players.length < LIMITS.minPlayers) players.push('');
  const rounds = list(raw.rounds);
  const topics = list(raw.superGame);
  const seconds = whole(raw.seconds, 5, 120, 15);

  return {
    version: 1,
    title: text(raw.title, LIMITS.title),
    year: whole(raw.year, LIMITS.minYear, LIMITS.maxYear, 2026),
    players,
    rounds: [round(rounds[0]), round(rounds[1])],
    superGame: fill(LIMITS.topics, i => ({ name: text(record(topics[i]).name, LIMITS.topic), ...question(topics[i]) })),
    seconds: TIMER_OPTIONS.includes(seconds) ? seconds : 15,
    cats: whole(raw.cats, 0, LIMITS.maxCats, 2),
  };
}
