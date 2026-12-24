import { useState, type CSSProperties, type FormEvent } from 'react';
import { Check } from 'lucide-react';
import type { Player, SuperGameTheme } from '@/types/game';
import { Button } from '@/components/ui/button';
import SuperBall from '@/components/SuperBall';

interface BettingPhaseProps {
  selectedTheme: SuperGameTheme;
  themeIndex: number;
  players: Player[];
  bets: Record<number, number>;
  onPlaceBet: (playerId: number, amount: number) => void;
  onComplete: () => void;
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
  const [currentBet, setCurrentBet] = useState<Record<number, string>>({});
  const [errors, setErrors] = useState<Record<number, string>>({});

  const handleBetChange = (playerId: number, value: string) => {
    setCurrentBet(prev => ({ ...prev, [playerId]: value }));
    setErrors(prev => ({ ...prev, [playerId]: '' }));
  };

  const handleAdd100 = (player: Player) => {
    const currentValue = parseInt(currentBet[player.id] || '0');
    handleBetChange(player.id, Math.min(currentValue + 100, player.score).toString());
  };

  const handleConfirmBet = (event: FormEvent, player: Player) => {
    event.preventDefault();
    const betValue = parseInt(currentBet[player.id] || '0');

    if (betValue < 1) {
      setErrors(prev => ({ ...prev, [player.id]: 'Минимальная ставка: 1 очко' }));
      return;
    }

    if (betValue > player.score) {
      setErrors(prev => ({ ...prev, [player.id]: `Можно поставить до ${player.score}` }));
      return;
    }

    onPlaceBet(player.id, betValue);
  };

  const allBetsPlaced = eligiblePlayers.every(p => bets[p.id] !== undefined);

  return (
    <main className="final">
      <SuperBall theme={selectedTheme} index={themeIndex} />

      <section className={`bets ${eligiblePlayers.length > 5 ? 'is-crowded' : ''}`}>
        <h1 className="final-title">Ставки</h1>
        <p className="final-note">
          От 1 очка до всего счёта. Верный ответ прибавит ставку, неверный отнимет.
        </p>

        <div className="bets-list">
          {eligiblePlayers.map(player => {
            const bet = bets[player.id];
            const hasBet = bet !== undefined;
            const draft = hasBet ? bet : parseInt(currentBet[player.id] || '0') || 0;
            const share = Math.max(0, Math.min(1, draft / player.score));

            return (
              <form
                key={player.id}
                className={`bet ${hasBet ? 'is-placed' : ''}`}
                style={{ '--share': share } as CSSProperties}
                onSubmit={event => handleConfirmBet(event, player)}
              >
                <span className="bet-who">
                  <span className="player-name">{player.name}</span>
                  <span className="bet-has">
                    {errors[player.id]
                      ? <span role="alert" className="bet-error">{errors[player.id]}</span>
                      : `на счету ${player.score}`}
                  </span>
                </span>

                {hasBet ? (
                  <span className="bet-done">
                    <Check aria-label="Ставка принята" />
                    {bet}
                  </span>
                ) : (
                  <span className="bet-controls">
                    <Button variant="outline" onClick={() => handleAdd100(player)} data-nav="near">+100</Button>
                    <Button variant="outline" onClick={() => handleBetChange(player.id, player.score.toString())}>
                      Ва-банк
                    </Button>
                    <input
                      id={`bet-${player.id}`}
                      type="number"
                      inputMode="numeric"
                      value={currentBet[player.id] || ''}
                      onChange={e => handleBetChange(player.id, e.target.value)}
                      placeholder="0"
                      aria-label={`Ставка игрока ${player.name}`}
                    />
                    <Button type="submit">Принять</Button>
                  </span>
                )}
              </form>
            );
          })}
        </div>

        <div className="final-next">
          {allBetsPlaced && (
            <Button size="xl" onClick={onComplete} data-nav="next">Открыть вопрос</Button>
          )}
        </div>
      </section>
    </main>
  );
}
