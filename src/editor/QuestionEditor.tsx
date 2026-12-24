import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import Ornament from '@/components/Ornament';
import type { OrnamentSpec } from '@/stage/stage';
import { ANSWER_NARROW, fitSize, QUESTION_NARROW } from '@/lib/fitSize';
import { uploadImage } from '@/quiz/api';
import { LIMITS, type QuizQuestion } from '@/quiz/schema';
import AutoText from './AutoText';
import ImageSlot from './ImageSlot';
import { shrink } from './shrink';

export interface Sibling {
  title: string;
  note: string;
}

interface QuestionEditorProps {
  quizKey: string;
  ballId: string;
  ball: OrnamentSpec;
  heading: ReactNode;
  /** Переключатель подсказок. */
  extra: ReactNode;
  question: QuizQuestion;
  siblings: Sibling[];
  index: number;
  onChange: (patch: Partial<QuizQuestion>) => void;
  onGo: (index: number) => void;
  /** Поменять местами с соседним вопросом: дешевле или дороже. */
  onSwap?: (index: number) => void;
  onClose: () => void;
}

/** Подбирает масштаб, при котором вопрос и ответ видны на экране вместе. */
function fitBoth(question: string, answer: string, width: number) {
  const sizes = {
    question: fitSize(question, QUESTION_NARROW),
    answer: Math.min(5.4, fitSize(answer, ANSWER_NARROW)),
  };
  const height = (text: string, size: number, leading: number) =>
    text.split('\n').reduce((sum, line) => sum + Math.ceil((line.length * 0.62 * size) / width), 0) * size * leading;
  let scale = 1;
  while (
    scale > 0.5 &&
    height(question, sizes.question * scale, 1.3) + height(answer, sizes.answer * scale, 1.06) > 26
  ) {
    scale -= 0.05;
  }
  return { question: sizes.question * scale, answer: sizes.answer * scale };
}

type Field = 'image' | 'answerImage';

export default function QuestionEditor({
  quizKey, ballId, ball, heading, extra, question, siblings, index, onChange, onGo, onSwap, onClose,
}: QuestionEditorProps) {
  const [busy, setBusy] = useState<Record<Field, boolean>>({ image: false, answerImage: false });
  const [errors, setErrors] = useState<Record<Field, string>>({ image: '', answerImage: '' });

  const upload = async (field: Field, file: Blob) => {
    setBusy(state => ({ ...state, [field]: true }));
    setErrors(state => ({ ...state, [field]: '' }));
    try {
      const { src } = await uploadImage(quizKey, await shrink(file));
      onChange({ [field]: src });
    } catch (error) {
      setErrors(state => ({ ...state, [field]: (error as Error).message }));
    } finally {
      setBusy(state => ({ ...state, [field]: false }));
    }
  };

  // Слушатели живут всё время, а обращаться должны к свежим данным
  const latest = useRef({ question, upload, onClose });
  useEffect(() => {
    latest.current = { question, upload, onClose };
  });

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const file = [...(event.clipboardData?.files ?? [])].find(f => f.type.startsWith('image/'));
      if (!file) return;
      event.preventDefault();
      const inAnswer = document.activeElement?.closest('.ed-answer') !== null;
      const field: Field = inAnswer || latest.current.question.image ? 'answerImage' : 'image';
      void latest.current.upload(field, file);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') latest.current.onClose();
    };
    document.addEventListener('paste', onPaste);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('paste', onPaste);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const long = question.text.length > 200;
  const pictures = Boolean(question.image || question.answerImage);
  const sizes = fitBoth(question.text || 'Напишите вопрос', question.answer || 'Напишите ответ', pictures ? 28 : 40);

  return (
    <main className="question is-editing">
      <header className="question-head">
        {heading}
        {extra}
        <Button variant="outline" onClick={onClose} className="question-close" data-hint="close">
          <ArrowLeft />
          Готово
        </Button>
      </header>

      <div className={`qbody has-media ${pictures ? '' : 'is-wordy'}`}>
        <div className="qbody-words">
          <AutoText
            hint="text"
            className={`qbody-text ${long ? 'is-long' : ''}`}
            style={{ '--size': sizes.question } as CSSProperties}
            value={question.text}
            onChange={text => onChange({ text })}
            label="Текст вопроса"
            placeholder="Напишите вопрос"
            max={LIMITS.question}
            multiline
            autoFocus={!question.text}
          />
          <div className="ed-answer">
            <p className="answer-label">Правильный ответ</p>
            <AutoText
              hint="answer"
              className="answer-text"
              style={{ '--size': sizes.answer } as CSSProperties}
              value={question.answer}
              onChange={answer => onChange({ answer })}
              label="Правильный ответ"
              placeholder="Напишите ответ"
              max={LIMITS.answer}
            />
          </div>
        </div>
        <div className="slots">
          <ImageSlot
            hint="picture"
            label="Картинка к вопросу"
            src={question.image}
            busy={busy.image}
            error={errors.image}
            onPick={file => void upload('image', file)}
            onRemove={() => onChange({ image: '' })}
          />
          <ImageSlot
            label="Картинка к ответу"
            src={question.answerImage}
            busy={busy.answerImage}
            error={errors.answerImage}
            onPick={file => void upload('answerImage', file)}
            onRemove={() => onChange({ answerImage: '' })}
          />
        </div>
      </div>

      <aside className="ed-side">
        <div className="ed-ball">
          <Ornament id={ballId} {...ball} entry="pop" />
        </div>
        {onSwap && (
          <div className="ed-swap">
            <Button variant="outline" onClick={() => onSwap(index - 1)} disabled={index === 0} data-tip="Поменять местами с соседним вопросом, который дешевле">
              <ChevronLeft />
              Дешевле
            </Button>
            <Button
              variant="outline"
              onClick={() => onSwap(index + 1)}
              disabled={index === siblings.length - 1}
              data-tip="Поменять местами с соседним вопросом, который дороже"
            >
              Дороже
              <ChevronRight />
            </Button>
          </div>
        )}
      </aside>

      <nav className="strip" aria-label="Соседние вопросы" data-hint="strip">
        {siblings.map((sibling, i) => (
          <button
            key={i}
            type="button"
            className={`strip-item ${i === index ? 'is-active' : ''}`}
            aria-current={i === index}
            onClick={() => onGo(i)}
          >
            <span className="strip-title">{sibling.title}</span>
            <span className="strip-note">{sibling.note}</span>
          </button>
        ))}
      </nav>
    </main>
  );
}
