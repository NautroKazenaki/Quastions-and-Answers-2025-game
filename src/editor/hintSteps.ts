import { hasAnswer, isFilled, type Quiz } from '@/quiz/schema';

/** Что сейчас видит автор квиза. */
export type Screen = 'board' | 'question' | 'super' | 'topic' | 'rules';
export type Side = 'top' | 'bottom' | 'left' | 'right';

export interface HintContext {
  /** null: поверх открыто окно, подсказки ждут. */
  screen: Screen | null;
  round: 1 | 2;
  quiz: Quiz;
  saved: boolean;
  /** Открыли пустой новый квиз, а в этом браузере уже есть другие. */
  hasOthers: boolean;
}

export interface HintStep {
  id: string;
  /** Метка data-hint у элемента, на который показываем. По умолчанию совпадает с id. */
  target?: string;
  on: Screen[];
  side: Side;
  text: string;
  /** Что ещё нельзя закрывать: это понадобится на том же шаге или сразу после. */
  clear?: string;
  /** Подпись кнопки. Без неё шаг проходят, нажав на сам элемент. */
  button?: string;
  /** Эта кнопка выключает подсказки: путь пройден. */
  last?: boolean;
  when?: (context: HintContext) => boolean;
  /** Уже сделано, показывать незачем. */
  done?: (context: HintContext) => boolean;
}

const boardQuestions = ({ quiz }: HintContext) => quiz.rounds.flat().flatMap(theme => theme.questions);
const allQuestions = (context: HintContext) => [...boardQuestions(context), ...context.quiz.superGame];
const started = (context: HintContext) => boardQuestions(context).some(isFilled);

const TABS: Screen[] = ['board', 'super', 'rules'];
const EDITING: Screen[] = ['question', 'topic'];
const NEXT = 'Дальше';

/** Показываем первый шаг, который подходит к экрану и ещё не пройден. */
export const HINT_STEPS: HintStep[] = [
  {
    id: 'mine', on: ['board'], side: 'bottom', button: 'Собрать новый',
    text: 'Уже начинали квиз? Он не пропал и ждёт здесь, в «Моих квизах».',
    when: context => context.hasOthers,
    done: context => !context.hasOthers,
  },
  {
    id: 'title', on: ['board'], side: 'bottom', button: NEXT,
    text: 'Начнём! Напишите здесь название квиза. Например, «День рождения Лены».',
    done: ({ quiz }) => quiz.title.trim() !== '',
  },
  {
    id: 'theme', on: ['board'], side: 'top', button: NEXT,
    text: 'Теперь первая тема. Например, «Наш отпуск» или «Кино».',
    done: ({ quiz }) => quiz.rounds.flat().some(theme => theme.name.trim() !== ''),
  },
  {
    id: 'pit', on: ['board'], side: 'bottom',
    text: 'Нажмите на этот кружок и напишите первый вопрос. Чем больше число, тем труднее должен быть вопрос.',
    done: started,
  },
  {
    id: 'topic-name', on: ['topic'], side: 'bottom', button: NEXT,
    text: 'Назовите тему. Игроки увидят только название, а вопрос откроется в самом конце.',
    done: ({ quiz }) => quiz.superGame.some(topic => topic.name.trim() !== ''),
  },
  {
    id: 'text', on: EDITING, side: 'right', button: NEXT, clear: '.ed-answer',
    text: 'Напишите вопрос. Короткий будет крупнее на экране.',
    done: context => allQuestions(context).some(isFilled),
  },
  {
    id: 'answer', on: EDITING, side: 'right', button: NEXT,
    text: 'А здесь правильный ответ. В игре он спрятан, пока ведущий не нажмёт «Показать ответ».',
    done: context => allQuestions(context).some(hasAnswer),
  },
  {
    id: 'picture', on: EDITING, side: 'right', button: 'Без картинки',
    text: 'Хотите картинку? Нажмите сюда и выберите фото. Можно и без неё.',
    done: context => allQuestions(context).some(q => q.image !== '' || q.answerImage !== ''),
  },
  {
    id: 'strip', on: ['question'], side: 'top', button: 'Понятно',
    text: 'Вопрос готов, он уже записан. Нажмите на другое число, чтобы написать следующий.',
  },
  {
    id: 'close', on: EDITING, side: 'bottom',
    text: 'Чтобы вернуться назад, нажмите «Готово».',
  },
  {
    id: 'more', target: 'filled', on: ['board'], side: 'bottom', button: NEXT,
    text: 'Вот ваш вопрос, теперь это шар. Заполните так же другие кружки. Пустые в игру не попадут, все заполнять не нужно.',
    when: started,
  },
  {
    id: 'round2', on: ['board'], side: 'top', button: NEXT,
    text: 'Здесь второй раунд, вопросы в нём вдвое дороже. Можно оставить пустым.',
    when: context => started(context) && context.round === 1,
  },
  {
    id: 'super', on: ['board', 'rules'], side: 'top', button: NEXT,
    text: 'Это финал: один вопрос, и игроки ставят на него свои очки. Тоже по желанию.',
    when: started,
    done: ({ quiz }) => quiz.superGame.some(isFilled),
  },
  {
    id: 'topic', on: ['super'], side: 'right', button: 'Пропустить',
    text: 'Нажмите на круг и добавьте тему финала. Лучше 3–6 тем: лишние игроки вычеркнут, останется одна.',
    done: ({ quiz }) => quiz.superGame.some(isFilled),
  },
  {
    id: 'players', on: ['board', 'super'], side: 'top',
    text: 'Нажмите сюда и впишите, кто будет играть.',
    when: started,
    done: ({ quiz }) => quiz.players.some(name => name.trim() !== ''),
  },
  {
    id: 'names', on: ['rules'], side: 'right', button: NEXT, clear: '.names ~ .btn',
    text: 'Впишите имена. Крестик убирает лишнего игрока. Нужны ещё? Нажмите «Добавить игрока», поместится до 20.',
    done: ({ quiz }) => quiz.players.every(name => name.trim() !== ''),
  },
  {
    id: 'seconds', on: ['rules'], side: 'bottom', button: NEXT,
    text: 'Сколько секунд даётся на ответ. Обычно хватает 15.',
  },
  {
    id: 'cats', on: ['rules'], side: 'bottom', button: NEXT,
    text: 'Кому выпадет кот в мешке, тот отдаст вопрос другому игроку. Не хотите котов, выберите 0.',
  },
  {
    id: 'back', target: 'round1', on: ['super', 'rules'], side: 'top',
    text: 'Теперь к вопросам: нажмите сюда.',
    when: context => !started(context),
  },
  {
    id: 'try', on: TABS, side: 'bottom', button: NEXT,
    text: 'Посмотрите, как квиз выглядит в игре. Он откроется в новой вкладке, испортить ничего нельзя.',
    when: started,
  },
  {
    id: 'save', on: TABS, side: 'bottom', button: 'Ещё не готово',
    text: 'Когда всё готово, нажмите «Сохранить». Появится ссылка, по которой друзья смогут играть.',
    when: started,
    done: context => context.saved,
  },
  {
    id: 'end', target: 'save', on: TABS, side: 'bottom', button: 'Спасибо, понятно', last: true,
    text: 'Квиз сохранён! Ссылка на него всегда здесь. Если что-то поменяете, сохраните ещё раз.',
    when: context => context.saved && started(context),
  },
];

export const findStep = (context: HintContext, seen: string[], busy: (step: HintStep) => boolean) =>
  HINT_STEPS.find(
    step =>
      context.screen !== null &&
      step.on.includes(context.screen) &&
      !seen.includes(step.id) &&
      (step.when?.(context) ?? true) &&
      // Пока в поле печатают, подсказка не убегает к следующему
      (!step.done?.(context) || busy(step)),
  );

export const targetOf = (step: HintStep) => `[data-hint~="${step.target ?? step.id}"]`;

export interface HintSettings {
  on: boolean;
  seen: string[];
}

const STORE = 'quiz-hints';

/** В первый раз подсказки включены. */
export function loadHints(): HintSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) ?? '');
    return { on: saved.on !== false, seen: Array.isArray(saved.seen) ? saved.seen : [] };
  } catch {
    return { on: true, seen: [] };
  }
}

export const saveHints = (settings: HintSettings) => localStorage.setItem(STORE, JSON.stringify(settings));
