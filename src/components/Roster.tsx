import { useRef, type MouseEvent, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import PlayersPanel, { type PlayersPanelProps } from '@/components/PlayersPanel';

interface RosterProps extends PlayersPanelProps {
  /** Кнопки для выбранного игрока. Главную отмечает data-main. */
  children: ReactNode;
}

/** Большая компания: сетка имён, а над ней кнопки для того, кого выбрали. */
export default function Roster({ children, onPlayerSelect, ...panel }: RosterProps) {
  const bar = useRef<HTMLDivElement>(null);

  const select = (playerId: number, event: MouseEvent<HTMLButtonElement>) => {
    flushSync(() => onPlayerSelect(playerId, event));
    // Имя выбрали с пульта: сразу встаём на кнопку, чтобы не идти к ней через весь ряд
    if (event.detail === 0) bar.current?.querySelector<HTMLElement>('[data-main]')?.focus();
  };

  return (
    <div className="roster">
      <div className="roster-bar" ref={bar}>{children}</div>
      <PlayersPanel {...panel} onPlayerSelect={select} />
    </div>
  );
}
