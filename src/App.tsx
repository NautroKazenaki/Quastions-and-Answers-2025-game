import { useState, useEffect } from 'react';
import { RotateCcw } from 'lucide-react';
import type { GameState, Player, Theme, SuperGameState, Answer, QuestionsData } from '@/types/game';
import { getPointsForRound } from '@/types/game';
import questionsData from '@/data/questions.json';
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
import type { World } from '@/stage/palette';

const STORAGE_KEY = 'new-year-quiz-state';

const initialPlayers: Player[] = [
  { id: 1, name: 'Даша', score: 0 },
  { id: 2, name: 'Настя', score: 0 },
  { id: 3, name: 'Ира', score: 0 },
  { id: 4, name: 'Артём', score: 0 },
  { id: 5, name: 'Максим', score: 0 },
];

function markRandomCatsInBag(themes: Theme[], count: number) {
  const allQuestions = themes.flatMap(theme => 
    theme.questions.map(q => ({ theme, question: q }))
  );
  
  // Перемешать и выбрать count случайных
  const shuffled = [...allQuestions].sort(() => Math.random() - 0.5);
  shuffled.slice(0, count).forEach(({ question }) => {
    question.isCatInBag = true;
  });
}

function initializeThemes(): Theme[] {
  const data = questionsData as QuestionsData;
  const themes = data.themes.map((themeData) => ({
    name: themeData.name,
    round: themeData.round,
    questions: themeData.questions.map((questionData, index) => {
      const media = questionData.media 
        ? {
            type: questionData.media.type as 'image' | 'video' | null,
            src: questionData.media.src as string | null
          }
        : undefined;

      // answer теперь всегда есть - или строка, или объект
      let answer: string | Answer;
      if (typeof questionData.answer === 'string') {
        answer = questionData.answer;
      } else {
        const answerMedia = questionData.answer?.media
          ? {
              type: questionData.answer.media.type as 'image' | 'video' | null,
              src: questionData.answer.media.src as string | null
            }
          : undefined;
        answer = {
          text: questionData.answer.text,
          media: answerMedia
        };
      }

      return {
        id: `${themeData.name}-${index}`,
        text: questionData.text,
        answered: false,
        isCatInBag: false,
        media,
        answer,
      };
    }),
  }));

  // Отметить 2 случайных вопроса в раунде 1
  markRandomCatsInBag(themes.filter(t => t.round === 1), 2);
  
  // Отметить 2 случайных вопроса в раунде 2
  markRandomCatsInBag(themes.filter(t => t.round === 2), 2);

  return themes;
}

function loadGameState(): GameState {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    try {
      return JSON.parse(saved);
    } catch {
      // Если не удалось распарсить, создаём новое состояние
    }
  }
  
  return {
    themes: initializeThemes(),
    players: initialPlayers,
    activePlayerId: null,
    currentQuestion: null,
    timerSeconds: 15,
    timerActive: false,
    currentRound: 1,
    superGameState: null,
    catInBagState: null,
  };
}

/** Есть ли что продолжать: тогда обложку не показываем. */
function hasProgress(state: GameState): boolean {
  return (
    state.currentRound !== 1 ||
    state.activePlayerId !== null ||
    state.currentQuestion !== null ||
    state.catInBagState !== null ||
    state.players.some(p => p.score !== 0) ||
    state.themes.some(t => t.questions.some(q => q.answered))
  );
}

const ROUND_NAMES = { 1: 'Раунд 1, разминка', 2: 'Раунд 2, решающий' } as const;

function App() {
  const [gameState, setGameState] = useState<GameState>(loadGameState);
  const [started, setStarted] = useState(() => hasProgress(gameState));
  const [confirmReset, setConfirmReset] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useKeyboardNavigation();

  // Сохранение состояния в localStorage при каждом изменении
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(gameState));
  }, [gameState]);

  // Проверка завершения раунда и автоматическое переключение
  useEffect(() => {
    if (gameState.currentRound === 1) {
      const round1Complete = gameState.themes
        .filter(t => t.round === 1)
        .every(theme => theme.questions.every(q => q.answered));
      
      if (round1Complete && !gameState.currentQuestion) {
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
      timerSeconds: 15,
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
      timerSeconds: 15,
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
        timerSeconds: 15,
        catInBagState: null, // Сбросить состояние Кота в мешке
      }));
    }
  };

  const handleResetGame = () => {
    setGameState({
      themes: initializeThemes(),
      players: initialPlayers,
      activePlayerId: null,
      currentQuestion: null,
      timerSeconds: 15,
      timerActive: false,
      currentRound: 1,
      superGameState: null,
      catInBagState: null,
    });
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

    // Преобразуем темы супер игры с правильными типами
    const data = questionsData as QuestionsData;
    const superGameThemes = data.superGame.themes.map((theme) => {
      const media = theme.media 
        ? {
            type: theme.media.type as 'image' | 'video' | null,
            src: theme.media.src as string | null
          }
        : undefined;

      // answer теперь всегда есть - или строка, или объект
      let answer: string | Answer;
      if (typeof theme.answer === 'string') {
        answer = theme.answer;
      } else {
        const answerMedia = theme.answer?.media
          ? {
              type: theme.answer.media.type as 'image' | 'video' | null,
              src: theme.answer.media.src as string | null
            }
          : undefined;
        answer = {
          text: theme.answer.text,
          media: answerMedia
        };
      }

      return {
        name: theme.name,
        question: theme.question,
        media,
        answer,
      };
    });

    setGameState(prev => ({
      ...prev,
      currentRound: 'super',
      superGameState: {
        phase: 'elimination',
        themes: superGameThemes,
        eliminatedThemes: [],
        selectedTheme: null,
        bets: {},
        answers: {},
        currentPlayerIndex: 0,
      },
    }));
  };

  const isRound2Complete = () => {
    return gameState.themes
      .filter(t => t.round === 2)
      .every(theme => theme.questions.every(q => q.answered));
  };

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
        themeCount={gameState.themes.length}
        questionCount={gameState.themes.reduce((sum, t) => sum + t.questions.length, 0)}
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
      scene = <Finale players={gameState.players} onReset={() => setConfirmReset(true)} />;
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
          <h1 className="table-title">Новогодняя викторина 2025</h1>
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
          fresh={gameState.themes.every(t => t.round !== currentRound || t.questions.every(q => !q.answered))}
          onQuestionSelect={handleQuestionSelect}
          onStartSuperGame={handleStartSuperGame}
          canStartSuperGame={currentRound === 2 && isRound2Complete()}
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
        onConfirm={handleResetGame}
        onCancel={() => setConfirmReset(false)}
      />
    </>
  );
}

export default App;
