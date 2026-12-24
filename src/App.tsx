import { lazy, Suspense } from 'react';
import Game from '@/components/Game';
import { MyQuizzes, PlayPage, TryPage } from '@/components/Pages';
import { defaultQuiz } from '@/quiz/game';

const Editor = lazy(() => import('@/editor/Editor'));

export default function App() {
  const path = location.pathname.replace(/\/+$/, '');
  const play = /^\/q\/([\w-]+)$/.exec(path);

  if (play) return <PlayPage id={play[1]} />;
  if (path === '/try') return <TryPage quizKey={location.hash.slice(1)} />;
  if (path === '/my') return <MyQuizzes />;
  if (path === '/edit') {
    return (
      <Suspense>
        <Editor />
      </Suspense>
    );
  }
  return <Game quiz={defaultQuiz} />;
}
