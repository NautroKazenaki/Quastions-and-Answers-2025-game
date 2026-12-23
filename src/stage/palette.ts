import { ROUND_1_POINTS, ROUND_2_POINTS } from '@/types/game';

export type RGB = [number, number, number];

/** Мир задаёт палитру всего экрана: шёлк, отражения в стекле и цвет текста. */
export type World = 'ruby' | 'emerald' | 'mandarin' | 'frost';

export interface WorldLight {
  deep: RGB;
  mid: RGB;
  sheen: RGB;
  floor: RGB;
  sky: RGB;
  key: RGB;
  snow: RGB;
}

/** sRGB hex → линейный цвет для шейдера. */
export function hex(value: string): RGB {
  const n = parseInt(value.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => v / 255) as RGB;
}

const lin = (value: string): RGB => hex(value).map(v => Math.pow(v, 1.7)) as RGB;

export const WORLDS: Record<World, WorldLight> = {
  ruby: {
    deep: hex('#23030b'),
    mid: hex('#8a0f24'),
    sheen: hex('#ff6a6f'),
    floor: lin('#2a050c'),
    sky: lin('#a8323f'),
    key: [1, 0.94, 0.88],
    snow: [1, 0.9, 0.88],
  },
  emerald: {
    deep: hex('#02150f'),
    mid: hex('#0b5a40'),
    sheen: hex('#7fe0b2'),
    floor: lin('#041c14'),
    sky: lin('#2f8463'),
    key: [1, 0.97, 0.88],
    snow: [0.9, 1, 0.95],
  },
  mandarin: {
    deep: hex('#c2430a'),
    mid: hex('#f88a22'),
    sheen: hex('#ffd08a'),
    floor: lin('#6b1f02'),
    sky: lin('#ff9a3d'),
    key: [1, 0.95, 0.85],
    snow: [1, 0.95, 0.85],
  },
  frost: {
    deep: hex('#c9d9e1'),
    mid: hex('#f6fafb'),
    sheen: hex('#ffffff'),
    floor: lin('#3d5866'),
    sky: lin('#dce9ef'),
    key: [1, 1, 1],
    snow: [1, 1, 1],
  },
};

export const MATERIAL = {
  satin: 0,
  gloss: 1,
  fluted: 2,
  prism: 3,
  mirror: 4,
  vessel: 5,
  cat: 6,
  string: 7,
} as const;

/** Чем дороже вопрос, тем драгоценнее отделка: иней, глянец, рифление, радуга, зеркало. */
export const VALUE_MATERIALS = [
  MATERIAL.satin,
  MATERIAL.gloss,
  MATERIAL.fluted,
  MATERIAL.prism,
  MATERIAL.mirror,
];

const LIGHT = hex('#fff6ea');
const DARK_RUBY = hex('#3a0410');
const DARK_FIR = hex('#02261b');

interface Finish {
  tint: RGB;
  ink: RGB;
}

const row = (...finishes: [string, RGB][]): Finish[] =>
  finishes.map(([tint, ink]) => ({ tint: lin(tint), ink }));

const RUBY_ROWS: Finish[][] = [
  row(['#ffcfc2', DARK_RUBY], ['#e3122f', LIGHT], ['#f2b27e', DARK_RUBY], ['#ff9fb0', LIGHT], ['#ffe9df', DARK_RUBY]),
  row(['#f08c86', DARK_RUBY], ['#b8415a', LIGHT], ['#f4d3c4', DARK_RUBY], ['#ffb58f', LIGHT], ['#ffb3a3', DARK_RUBY]),
  row(['#e2536a', LIGHT], ['#d9622a', LIGHT], ['#d9304a', DARK_RUBY], ['#ffc7e0', LIGHT], ['#ffd19c', DARK_RUBY]),
  row(['#ffe6cf', DARK_RUBY], ['#8f1030', LIGHT], ['#f7d9b0', DARK_RUBY], ['#ffa3a3', LIGHT], ['#f3e6e6', DARK_RUBY]),
];

const EMERALD_ROWS: Finish[][] = [
  row(['#d3efdc', DARK_FIR], ['#0f9a68', LIGHT], ['#f6cf86', DARK_FIR], ['#a8ffd9', LIGHT], ['#eef7ee', DARK_FIR]),
  row(['#79c39c', DARK_FIR], ['#c98a2b', LIGHT], ['#2fa87c', DARK_FIR], ['#ffe2a0', LIGHT], ['#ffd689', DARK_FIR]),
  row(['#2c8a68', LIGHT], ['#1d7f8c', LIGHT], ['#d8efe0', DARK_FIR], ['#9fe8ff', LIGHT], ['#a9e8c8', DARK_FIR]),
  row(['#f6efda', DARK_FIR], ['#0b6e5c', LIGHT], ['#eeb765', DARK_FIR], ['#c8ffe8', LIGHT], ['#f7f0dc', DARK_FIR]),
];

export function boardFinish(round: number, rowIndex: number, column: number): Finish {
  const rows = round === 2 ? EMERALD_ROWS : RUBY_ROWS;
  return rows[rowIndex % rows.length][column % 5];
}

/** Шесть разных игрушек для тем супер-игры. */
export const SUPER_FINISHES = [
  { material: MATERIAL.gloss, tint: lin('#d81432') },
  { material: MATERIAL.fluted, tint: lin('#e9eef2') },
  { material: MATERIAL.prism, tint: lin('#bfe6ff') },
  { material: MATERIAL.satin, tint: lin('#f7a13a') },
  { material: MATERIAL.mirror, tint: lin('#f4f8fb') },
  { material: MATERIAL.gloss, tint: lin('#0e8a62') },
];

export const CHAMPAGNE: RGB = [0.98, 0.5, 0.15];
export const CHAMPAGNE_HOT: RGB = [0.98, 0.17, 0.09];
export const MIRROR = lin('#fff0e8');
export const INK_LIGHT = LIGHT;

/** Все надписи, которые краской лежат на шарах. */
export const LABELS = [...new Set([...ROUND_1_POINTS, ...ROUND_2_POINTS])].map(String);

export const CONFETTI: RGB[] = [
  hex('#ffd98f'),
  hex('#fff3e2'),
  hex('#ff5a6a'),
  hex('#6fe0b0'),
  hex('#ffa24a'),
];
