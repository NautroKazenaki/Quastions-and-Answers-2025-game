import { useState } from 'react';
import type { Answer, MediaContent } from '@/types/game';
import { ANSWER, ANSWER_NARROW, fitSize, QUESTION, QUESTION_NARROW } from '@/lib/fitSize';
import AnswerDisplay from './AnswerDisplay';
import MediaDisplay from './MediaDisplay';
import { answerOf } from '@/quiz/game';
import { typo } from '@/lib/utils';

interface QuestionBodyProps {
  text: string;
  media?: MediaContent;
  answer: string | Answer;
}

export default function QuestionBody({ text, media, answer }: QuestionBodyProps) {
  const [showAnswer, setShowAnswer] = useState(false);
  const [brokenSrc, setBrokenSrc] = useState<string | null>(null);
  const answerObj = answerOf(answer);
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
