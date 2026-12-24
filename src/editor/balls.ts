/** Имена шаров для сцены: по ним шар перелетает с доски на экран вопроса. */
export const ballId = (round: number, row: number, column: number) => `edit-${round}-${row}-${column}`;
export const topicBallId = (index: number) => `edit-super-${index}`;
