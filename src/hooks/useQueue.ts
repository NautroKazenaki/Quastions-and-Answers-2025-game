import { useState } from 'react';
import type { Player } from '@/types/game';

/** Ведёт по игрокам: текущий тот, до кого дошла очередь, или тот, кого выбрали вручную. */
export function useQueue(players: Player[], isDone: (player: Player) => boolean) {
  const [chosen, choose] = useState<number | null>(null);
  const current = players.find(p => p.id === chosen) ?? players.find(p => !isDone(p));

  const advance = () => {
    const from = players.findIndex(p => p === current);
    const next = [...players.slice(from + 1), ...players.slice(0, from)].find(p => !isDone(p));
    choose(next?.id ?? null);
  };

  return { current, choose, advance };
}
