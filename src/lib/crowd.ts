import type { CSSProperties } from 'react';
import type { Player } from '@/types/game';

/**
 * До восьми игроков стоят в один ряд, и у каждого свои кнопки.
 * Если их больше, имена встают в сетку, а кнопки одни: для того, кого выбрали.
 */
export const isCrowd = (count: number) => count > 8;

/** Сетка имён. width это её ширина в единицах --u: по ней каждое имя набрано так крупно, как влезает. */
export const crowdGrid = (players: Player[], columns: number, width: number) =>
  ({
    '--cols': columns,
    '--rows': Math.ceil(players.length / columns),
    '--cell': width / columns - 1.2,
    '--longest': Math.max(4, ...players.map(p => p.name.length)),
  }) as CSSProperties;

/** Длина имени в буквах. extra это место под номер рядом с именем. */
export const nameFit = (name: string, extra = 0) => ({ '--own': Math.max(4, name.length + extra) }) as CSSProperties;
