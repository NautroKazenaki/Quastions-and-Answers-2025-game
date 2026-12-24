interface Fit {
  /** Пары «до скольких знаков, какой кегль» в единицах --u. */
  steps: [number, number][];
  /** Ширина строки в знаках кегля 1: по ней самое длинное слово влезает целиком. */
  line: number;
}

/** Чем короче текст, тем крупнее он набран: экран всегда заполнен. */
export function fitSize(text: string, { steps, line }: Fit): number {
  const size = steps.find(([limit]) => text.length <= limit)?.[1] ?? steps[steps.length - 1][1];
  const longest = Math.max(1, ...text.split(/[\s-]+/).map(word => word.length));
  return Math.min(size, Math.round((line / longest) * 100) / 100);
}

export const QUESTION: Fit = { line: 108, steps: [[30, 6.4], [60, 5.2], [110, 4.2], [170, 3.5], [250, 3], [340, 2.6], [Infinity, 2.15]] };
export const QUESTION_NARROW: Fit = { line: 47, steps: [[30, 4.8], [70, 3.9], [120, 3.2], [200, 2.6], [250, 2.1], [Infinity, 1.75]] };
export const ANSWER: Fit = { line: 116, steps: [[14, 8.4], [24, 6.6], [45, 5], [90, 3.8], [140, 3.1], [Infinity, 2.6]] };
export const ANSWER_NARROW: Fit = { line: 51, steps: [[9, 7], [14, 5.4], [26, 4.2], [50, 3.4], [90, 2.6], [Infinity, 2.1]] };
export const TITLE: Fit = { line: 120, steps: [[22, 5.6], [30, 4.4], [Infinity, 3.5]] };
export const HEADER: Fit = { line: 100, steps: [[30, 3], [Infinity, 2.5]] };
export const HEADER_FIELD: Fit = { line: 60, steps: [[20, 3], [Infinity, 2.2]] };
export const THEME: Fit = { line: 47, steps: [[24, 3.5], [Infinity, 2.8]] };
export const TOPIC: Fit = { line: 28, steps: [[Infinity, 2.7]] };
