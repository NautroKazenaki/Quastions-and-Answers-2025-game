import { useState, useEffect, type CSSProperties } from 'react';
import { RotateCcw } from 'lucide-react';
import type { GameState, SuperGameState } from '@/types/game';
import { getPointsForRound } from '@/types/game';
import { hasProgress, loadGame, newGame, type GameQuiz } from '@/quiz/game';
import GameBoard from '@/components/GameBoard';
import PlayersPanel from '@/components/PlayersPanel';
import QuestionView from '@/components/QuestionView';
import SuperGame from '@/components/SuperGame';
import CatInBagModal from '@/components/CatInBagModal';
import ConfirmDialog from '@/components/ConfirmDialog';
import CoverScreen from '@/components/CoverScreen';
import Finale from '@/components/Finale';
import Stage from '@/components/Stage';
import { Button } from '@/components/ui/button';
import { useKeyboardNavigation } from '@/hooks/useKeyboardNavigation';
import { fitSize, HEADER } from '@/lib/fitSize';
import type { World } from '@/stage/palette';

const ROUND_NAMES = { 1: 'Раунд 1, разминка', 2: 'Раунд 2, решающий' } as const;

interface GameProps {
  quiz: GameQuiz;
  /** Ссылка для правок, если этот квиз собран в этом браузере. */
  editUrl?: string;
}

export default function Game({ quiz, editUrl }: GameProps) {
  const [gameState, setGameState] = useState<GameState>(() => loadGame(quiz));
  const [started, setStarted] = useState(() => hasProgress(gameState));
  const [confirmReset, setConfirmReset] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useKeyboardNavigation();

  // Сохранение состояния в localStorage при каждом изменении
  useEffect(() => {
    localStorage.setItem(quiz.storageKey, JSON.stringify(gameState));
  }, [gameState, quiz.storageKey]);

  // Проверка завершения раунда и автоматическое переключение
  useEffect(() => {
    if (gameState.currentRound === 1) {
      const round1Complete = gameState.themes
        .filter(t => t.round === 1)
        .every(theme => theme.questions.every(q => q.answered));
      const hasRound2 = gameState.themes.some(t => t.round === 2);

      if (round1Complete && hasRound2 && !gameState.currentQuestion) {
        setTimeout(() => {
          setGameState(prev => ({
            ...prev,
            currentRound: 2,
          }));
        }, 500);
      }
    } else if (gameState.currentRound === 2) {
      // Не переключаем автоматически на супер игру, только показываем кнопку
    }
  }, [gameState.themes, gameState.currentQuestion, gameState.currentRound]);

  const handlePlayerSelect = (playerId: number) => {
    setGameState(prev => ({
      ...prev,
      activePlayerId: playerId,
    }));
  };

  const handleQuestionSelect = (themeIndex: number, questionIndex: number) => {
    const theme = gameState.themes[themeIndex];
    const question = theme.questions[questionIndex];
    
    if (question.answered) return;
    
    const pointValues = getPointsForRound(theme.round);
    const pointValue = pointValues[questionIndex];

    // Проверка на Кота в мешке
    if (question.isCatInBag) {
      setGameState(prev => ({
        ...prev,
        catInBagState: {
          isActive: true,
          originalPlayerId: prev.activePlayerId,
          selectedPlayerId: null,
          themeIndex,
          questionIndex,
          pointValue,
        },
      }));
      // Показать модалку выбора игрока, не открывать вопрос пока
      return;
    }

    setGameState(prev => ({
      ...prev,
      currentQuestion: {
        themeIndex,
        questionIndex,
        pointValue,
      },
      timerSeconds: quiz.seconds,
      timerActive: false,
    }));
  };

  const handleCatPlayerSelect = (playerId: number) => {
    if (!gameState.catInBagState) return;

    const { themeIndex, questionIndex, pointValue } = gameState.catInBagState;
    if (themeIndex === null || questionIndex === null || pointValue === null) return;

    // Установить выбранного игрока как активного и открыть вопрос
    setGameState(prev => ({
      ...prev,
      activePlayerId: playerId,
      catInBagState: {
        ...prev.catInBagState!,
        selectedPlayerId: playerId,
      },
      currentQuestion: {
        themeIndex,
        questionIndex,
        pointValue,
      },
      timerSeconds: quiz.seconds,
      timerActive: false,
    }));
  };

  const handleStartTimer = () => {
    setGameState(prev => ({
      ...prev,
      timerActive: true,
    }));
  };

  const handleStopTimer = () => {
    setGameState(prev => ({
      ...prev,
      timerActive: false,
    }));
  };

  const handleAwardPoints = (playerId: number, points: number) => {
    setGameState(prev => ({
      ...prev,
      players: prev.players.map(player =>
        player.id === playerId
          ? { ...player, score: player.score + points }
          : player
      ),
    }));
  };

  const handleDeductPoints = (playerId: number, points: number) => {
    setGameState(prev => ({
      ...prev,
      players: prev.players.map(player =>
        player.id === playerId
          ? { ...player, score: player.score - points }
          : player
      ),
    }));
  };

  const handleCloseQuestion = () => {
    if (gameState.currentQuestion) {
      const { themeIndex, questionIndex } = gameState.currentQuestion;
      
      setGameState(prev => ({
        ...prev,
        themes: prev.themes.map((theme, tIndex) =>
          tIndex === themeIndex
            ? {
                ...theme,
                questions: theme.questions.map((q, qIndex) =>
                  qIndex === questionIndex ? { ...q, answered: true } : q
                ),
              }
            : theme
        ),
        currentQuestion: null,
        timerActive: false,
        timerSeconds: quiz.seconds,
        catInBagState: null, // Сбросить состояние Кота в мешке
      }));
    }
  };

  const handleResetGame = () => {
    setGameState(newGame(quiz));
    setConfirmReset(false);
    setNotice(null);
    setStarted(false);
  };

  const handleStartSuperGame = () => {
    const eligiblePlayers = gameState.players.filter(p => p.score > 0);
    if (eligiblePlayers.length === 0) {
      setNotice('В супер-игру проходят только игроки с положительным счётом, а таких пока нет.');
      return;
    }

    setGameState(prev => ({
      ...prev,
      currentRound: 'super',
      superGameState: {
        phase: 'elimination',
        themes: quiz.superGame,
        eliminatedThemes: [],
        selectedTheme: null,
        bets: {},
        answers: {},
        currentPlayerIndex: 0,
      },
    }));
  };

  /** Итоги без супер-игры: её нет в квизе или играть в неё некому. */
  const handleFinish = () => {
    setGameState(prev => ({ ...prev, currentRound: 'super', superGameState: null }));
  };

  // Прошлые раунды не считаем: автор мог дописать туда вопрос уже во время игры
  const boardComplete = gameState.themes
    .filter(theme => theme.round >= Number(gameState.currentRound))
    .every(theme => theme.questions.every(q => q.answered));

  const handleUpdateSuperGame = (updates: Partial<SuperGameState>) => {
    setGameState(prev => ({
      ...prev,
      superGameState: prev.superGameState ? {
        ...prev.superGameState,
        ...updates,
      } : null,
    }));
  };

  const handleCompleteSuperGame = () => {
    if (!gameState.superGameState) return;

    // Применяем результаты ставок к очкам игроков
    const updatedPlayers = gameState.players.map(player => {
      const bet = gameState.superGameState?.bets[player.id];
      const answer = gameState.superGameState?.answers[player.id];
      
      if (bet !== undefined && answer !== null && answer !== undefined) {
        return {
          ...player,
          score: answer ? player.score + bet : player.score - bet,
        };
      }
      return player;
    });

    setGameState(prev => ({
      ...prev,
      players: updatedPlayers,
      superGameState: null,
    }));
  };

  // Таймер
  useEffect(() => {
    if (gameState.timerActive && gameState.timerSeconds > 0) {
      const timer = setTimeout(() => {
        setGameState(prev => ({
          ...prev,
          timerSeconds: prev.timerSeconds - 1,
        }));
      }, 1000);
      return () => clearTimeout(timer);
    } else if (gameState.timerSeconds === 0) {
      setGameState(prev => ({
        ...prev,
        timerActive: false,
      }));
    }
  }, [gameState.timerActive, gameState.timerSeconds]);

  const { currentRound, currentQuestion, catInBagState, superGameState } = gameState;
  const catWaiting =
    catInBagState?.isActive &&
    !currentQuestion &&
    catInBagState.themeIndex !== null &&
    catInBagState.questionIndex !== null &&
    catInBagState.pointValue !== null;

  let world: World = currentRound === 2 ? 'emerald' : 'ruby';
  let calm = 0.5;
  let scene;

  if (!started) {
    calm = 0.05;
    scene = (
      <CoverScreen
        quiz={quiz}
        editUrl={editUrl}
        onStart={() => setStarted(true)}
      />
    );
  } else if (currentRound === 'super') {
    if (superGameState) {
      world = 'frost';
      calm = 0.35;
      scene = (
        <SuperGame
          superGameState={superGameState}
          players={gameState.players}
          onUpdateSuperGame={handleUpdateSuperGame}
          onComplete={handleCompleteSuperGame}
        />
      );
    } else {
      calm = 0.1;
      scene = <Finale year={quiz.year} players={gameState.players} onReset={() => setConfirmReset(true)} />;
    }
  } else if (catWaiting) {
    world = 'mandarin';
    calm = 0.3;
    scene = (
      <CatInBagModal
        questionId={gameState.themes[catInBagState.themeIndex!].questions[catInBagState.questionIndex!].id}
        players={gameState.players}
        currentPlayerId={catInBagState.originalPlayerId}
        pointValue={catInBagState.pointValue!}
        onSelectPlayer={handleCatPlayerSelect}
      />
    );
  } else if (currentQuestion) {
    const theme = gameState.themes[currentQuestion.themeIndex];
    calm = 0.72;
    scene = (
      <QuestionView
        question={theme.questions[currentQuestion.questionIndex]}
        themeName={theme.name}
        pointValue={currentQuestion.pointValue}
        players={gameState.players}
        activePlayerId={gameState.activePlayerId}
        timerSeconds={gameState.timerSeconds}
        timerActive={gameState.timerActive}
        timerTotal={quiz.seconds}
        onStartTimer={handleStartTimer}
        onStopTimer={handleStopTimer}
        onAwardPoints={handleAwardPoints}
        onDeductPoints={handleDeductPoints}
        onClose={handleCloseQuestion}
        onPlayerSelect={handlePlayerSelect}
        catInBagState={catInBagState}
      />
    );
  } else {
    scene = (
      <main className="table">
        <header className="table-head">
          <h1 className="table-title" style={{ '--size': fitSize(quiz.title, HEADER) } as CSSProperties}>
            {quiz.title} {quiz.year}
          </h1>
          <p className="table-round">{ROUND_NAMES[currentRound]}</p>
          <Button variant="ghost" onClick={() => setConfirmReset(true)}>
            <RotateCcw />
            Начать заново
          </Button>
        </header>
        <GameBoard
          key={currentRound}
          themes={gameState.themes}
          currentRound={currentRound}
          fresh={gameState.themes.every(t => t.round !== currentRound || t.questions.every(q => q.blank || !q.answered))}
          onQuestionSelect={handleQuestionSelect}
          onStartSuperGame={handleStartSuperGame}
          onFinish={handleFinish}
          complete={boardComplete}
          hasSuperGame={quiz.superGame.length > 0}
          notice={notice}
        />
        <PlayersPanel
          players={gameState.players}
          activePlayerId={gameState.activePlayerId}
          onPlayerSelect={handlePlayerSelect}
        />
      </main>
    );
  }

  return (
    <>
      <Stage world={world} calm={calm} />
      {scene}
      <ConfirmDialog
        open={confirmReset}
        title="Начать заново?"
        note="Очки и сыгранные вопросы сотрутся, вернуть их не получится."
        cancel="Играть дальше"
        confirm="Начать заново"
        onConfirm={handleResetGame}
        onCancel={() => setConfirmReset(false)}
      />
    </>
  );
}

