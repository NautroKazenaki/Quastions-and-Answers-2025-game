import { Eye, EyeOff } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface AnswerDisplayProps {
  text: string;
  size: number;
  isVisible: boolean;
  onToggle: () => void;
}

export default function AnswerDisplay({ text, size, isVisible, onToggle }: AnswerDisplayProps) {
  return (
    <div className="answer">
      {isVisible && (
        <div className="answer-reveal" role="status">
          <p className="answer-label">Правильный ответ</p>
          <p className="answer-text" style={{ '--size': size } as React.CSSProperties}>
            {text}
          </p>
        </div>
      )}
      <Button variant="outline" size="lg" onClick={onToggle} data-nav="start">
        {isVisible ? <EyeOff /> : <Eye />}
        {isVisible ? 'Скрыть ответ' : 'Показать ответ'}
      </Button>
    </div>
  );
}
