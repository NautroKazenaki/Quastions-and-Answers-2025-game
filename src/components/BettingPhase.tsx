import { useState, type CSSProperties, type FormEvent } from 'react';
import { Check } from 'lucide-react';
import type { Player, SuperGameTheme } from '@/types/game';
import { Button } from '@/components/ui/button';
import Roster from '@/components/Roster';
import SuperBall from '@/components/SuperBall';
import { useQueue } from '@/hooks/useQueue';
import { isCrowd } from '@/lib/crowd';

interface BettingPhaseProps {
  selectedTheme: SuperGameTheme;
  themeIndex: number;
  players: Player[];
  bets: Record<number, number>;
  onPlaceBet: (playerId: number, amount: number) => void;
  onComplete: () => void;
}

interface BetFormProps {
  player: Player;
  /** Принятая ставка: вместо полей показываем её. */
  bet?: number;
  start?: string;
  autoFocus?: boolean;
  /** typed: сумму набирали руками, значит, и следующую наберут. */
  onPlace: (amount: number, typed: boolean) => void;
}

function BetForm({ player, bet, start = '', autoFocus, onPlace }: BetFormProps) {
  const [draft, setDraft] = useState(start);
  const [error, setError] = useState('');
  const hasBet = bet !== undefined;
  const amount = parseInt(draft || '0') || 0;
  const share = Math.max(0, Math.min(1, (hasBet ? bet : amount) / player.score));

  const change = (value: string) => {
    setDraft(value);
    setError('');
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (amount < 1) setError('Минимальная ставка: 1 очко');
    else if (amount > player.score) setError(`Можно поставить до ${player.score}`);
    else onPlace(amount, document.activeElement instanceof HTMLInputElement);
  };

  return (
    <form
      className={`bet ${hasBet ? 'is-placed' : ''}`}
      style={{ '--share': share } as CSSProperties}
      onSubmit={submit}
    >
      <span className="bet-who">
        <span className="player-name">{player.name}</span>
        <span className="bet-has">
          {error ? <span role="alert" className="bet-error">{error}</span> : `на счету ${player.score}`}
        </span>
      </span>

      {hasBet ? (
        <span className="bet-done">
          <Check aria-label="Ставка принята" />
          {bet}
        </span>
      ) : (
        <span className="bet-controls">
          <Button
            variant="outline"
            onClick={() => change(Math.min(amount + 100, player.score).toString())}
            data-nav="near"
            data-main
          >
            +100
          </Button>
          <Button variant="outline" onClick={() => change(player.score.toString())}>
            Ва-банк
          </Button>
          <input
            id={`bet-${player.id}`}
            type="number"
            inputMode="numeric"
            value={draft}
            onChange={e => change(e.target.value)}
            placeholder="0"
            autoFocus={autoFocus}
            aria-label={`Ставка игрока ${player.name}`}
          />
          <Button type="submit">Принять</Button>
        </span>
      )}
    </form>
  );
}

export default function BettingPhase({
  selectedTheme,
  themeIndex,
  players,
  bets,
  onPlaceBet,
  onComplete,
}: BettingPhaseProps) {
  const eligiblePlayers = players.filter(p => p.score > 0);
  const crowd = isCrowd(eligiblePlayers.length);
  const allBetsPlaced = eligiblePlayers.every(p => bets[p.id] !== undefined);

  const { current, choose, advance } = useQueue(eligiblePlayers, p => bets[p.id] !== undefined);
  const [typing, setTyping] = useState(false);

  return (
    <main className="final">
      <SuperBall theme={selectedTheme} index={themeIndex} />

      <section className={`bets ${crowd ? 'is-full' : eligiblePlayers.length > 5 ? 'is-crowded' : ''}`}>
        <h1 className="final-title">Ставки</h1>
        <p className="final-note">
          От 1 очка до всего счёта. Верный ответ прибавит ставку, неверный отнимет.
        </p>

        {crowd ? (
          <Roster
            players={eligiblePlayers}
            activePlayerId={current?.id ?? null}
            onPlayerSelect={id => {
              setTyping(false);
              choose(id);
            }}
            label="Чья ставка"
            columns={eligiblePlayers.length > 12 ? 5 : 4}
            width={62}
            mark={player => {
              const bet = bets[player.id];
              return bet === undefined ? undefined : { value: `✓ ${bet}`, label: `ставка ${bet}`, tone: 'placed' };
            }}
          >
            {current ? (
              <BetForm
                key={current.id}
                player={current}
                start={bets[current.id]?.toString()}
                autoFocus={typing}
                onPlace={(amount, typed) => {
                  setTyping(typed);
                  onPlaceBet(current.id, amount);
                  advance();
                }}
              />
            ) : (
              <p className="roster-who">Все ставки приняты. Чтобы изменить, нажмите на&nbsp;имя.</p>
            )}
          </Roster>
        ) : (
          <div className="bets-list">
            {eligiblePlayers.map(player => (
              <BetForm
                key={player.id}
                player={player}
                bet={bets[player.id]}
                onPlace={amount => onPlaceBet(player.id, amount)}
              />
            ))}
          </div>
        )}

        <div className="final-next">
          {allBetsPlaced && (
            <Button size="xl" onClick={onComplete} data-nav="next">Открыть вопрос</Button>
          )}
        </div>
      </section>
    </main>
  );
}
