import { useState } from 'react';
import type { Answer, MediaContent } from '@/types/game';
import AnswerDisplay from './AnswerDisplay';
import MediaDisplay from './MediaDisplay';
import { typo } from '@/lib/utils';

interface QuestionBodyProps {
  text: string;
  media?: MediaContent;
  answer: string | Answer;
}

/** Чем короче текст, тем крупнее он набран: экран всегда заполнен. */
function fitSize(text: string, steps: [number, number][]): number {
  return steps.find(([limit]) => text.length <= limit)?.[1] ?? steps[steps.length - 1][1];
}

const QUESTION: [number, number][] = [[30, 6.4], [60, 5.2], [110, 4.2], [170, 3.5], [250, 3], [340, 2.6], [Infinity, 2.15]];
const QUESTION_NARROW: [number, number][] = [[30, 4.8], [70, 3.9], [120, 3.2], [200, 2.6], [Infinity, 2.1]];
const ANSWER: [number, number][] = [[14, 8.4], [24, 6.6], [45, 5], [90, 3.8], [140, 3.1], [Infinity, 2.6]];
const ANSWER_NARROW: [number, number][] = [[9, 7], [14, 5.4], [26, 4.2], [50, 3.4], [Infinity, 2.6]];

export default function QuestionBody({ text, media, answer }: QuestionBodyProps) {
  const [showAnswer, setShowAnswer] = useState(false);
  const [brokenSrc, setBrokenSrc] = useState<string | null>(null);
  const answerObj: Answer = typeof answer === 'string' ? { text: answer } : answer;
  const wanted = showAnswer && answerObj.media?.src ? answerObj.media : media;
  // Файл не нашёлся: показываем вопрос без картинки, а не битую рамку
  const shown = wanted?.src === brokenSrc ? undefined : wanted;
  const hasMedia = Boolean(shown?.src);
  const size = fitSize(text, hasMedia ? QUESTION_NARROW : QUESTION);
  const longText = text.length > 200;

  return (
    <div className={`qbody ${hasMedia ? 'has-media' : ''} ${showAnswer ? 'is-answered' : ''}`}>
      <div className="qbody-words">
        <p
          className={`qbody-text ${longText ? 'is-long' : ''}`}
          style={{ '--size': size } as React.CSSProperties}
        >
          {typo(text)}
        </p>
        <AnswerDisplay
          text={typo(answerObj.text)}
          size={fitSize(answerObj.text, hasMedia ? ANSWER_NARROW : ANSWER)}
          isVisible={showAnswer}
          onToggle={() => setShowAnswer(!showAnswer)}
        />
      </div>
      <MediaDisplay media={shown} onError={() => setBrokenSrc(shown?.src ?? null)} />
    </div>
  );
}
