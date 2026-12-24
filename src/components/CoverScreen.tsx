import type { CSSProperties } from 'react';
import { Button } from '@/components/ui/button';
import Ornament from '@/components/Ornament';
import { MATERIAL, MIRROR } from '@/stage/palette';
import { fitSize, TITLE } from '@/lib/fitSize';
import { plural, typo } from '@/lib/utils';
import type { GameQuiz } from '@/quiz/game';
import { hasOwnQuizzes } from '@/quiz/library';

interface CoverScreenProps {
  quiz: GameQuiz;
  editUrl?: string;
  onStart: () => void;
}

export default function CoverScreen({ quiz, editUrl, onStart }: CoverScreenProps) {
  const themes = quiz.themes.length;
  const questions = quiz.themes.reduce((sum, t) => sum + t.questions.filter(Boolean).length, 0);
  const counts = `${plural(themes, 'тема', 'темы', 'тем')}, ${plural(questions, 'вопрос', 'вопроса', 'вопросов')}`;
  // Ноль в годе заменяет зеркальный шар
  const digits = String(quiz.year).split('');

  return (
    <main className="cover">
      <h1 className="sr-only">{quiz.title} {quiz.year}</h1>
      <div className="cover-year" aria-hidden="true">
        {digits.map((digit, i) =>
          i === 1 ? (
            <span className="cover-zero" key={i}>
              <Ornament id="cover" material={MATERIAL.mirror} tint={MIRROR} hang sparkle entry="drop" />
            </span>
          ) : (
            <span className="cover-digit" key={i} style={{ '--i': Math.max(0, i - 1) } as CSSProperties}>{digit}</span>
          ),
        )}
      </div>
      <div className="cover-foot">
        <p className="cover-title" style={{ '--size': fitSize(quiz.title, TITLE) } as CSSProperties} aria-hidden="true">
          {typo(quiz.title)}
        </p>
        <p className="cover-note">
          {typo(quiz.superGame.length > 0 ? `${counts} и супер-игра под занавес` : counts)}
        </p>
        <Button size="xl" onClick={onStart} autoFocus>
          Начать игру
        </Button>
      </div>
      <a className="cover-own" href={editUrl ?? (hasOwnQuizzes() ? '/my' : '/edit')}>
        {editUrl ? 'Изменить квиз' : 'Собрать свой квиз'}
      </a>
    </main>
  );
}
