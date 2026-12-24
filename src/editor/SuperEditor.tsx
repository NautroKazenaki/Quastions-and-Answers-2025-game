import type { CSSProperties } from 'react';
import { Plus } from 'lucide-react';
import Ornament from '@/components/Ornament';
import { SUPER_FINISHES } from '@/stage/palette';
import { stage } from '@/stage/stage';
import { hasAnswer, isFilled, type SuperTopic } from '@/quiz/schema';
import { fitSize, TOPIC } from '@/lib/fitSize';
import { typo } from '@/lib/utils';
import { topicBallId } from './balls';

interface SuperEditorProps {
  topics: SuperTopic[];
  onOpen: (index: number) => void;
}

const HEIGHTS = [2, 7, 0.5, 5.5, 1.5, 7.5];

export default function SuperEditor({ topics, onOpen }: SuperEditorProps) {
  return (
    <section className="ed-topics" aria-label="Темы супер-игры">
      {topics.map((topic, index) => {
        const id = topicBallId(index);
        const filled = isFilled(topic);
        const silent = filled && !hasAnswer(topic);
        return (
          <button
            key={index}
            type="button"
            className="ed-topic"
            data-hint={index === 0 ? 'topic' : undefined}
            data-tip={silent ? 'Точка значит, что нет ответа. Нажмите и допишите' : filled ? 'Нажмите, чтобы изменить' : 'Добавить тему'}
            style={{ '--drop': HEIGHTS[index] } as CSSProperties}
            onClick={() => onOpen(index)}
            onPointerEnter={() => stage.hover(id, true)}
            onPointerLeave={() => stage.hover(id, false)}
          >
            <span className={`ed-topic-ball ${filled ? '' : 'is-empty'} ${silent ? 'is-silent' : ''}`}>
              {filled ? <Ornament id={id} {...SUPER_FINISHES[index]} hang entry="drop" delay={index * 0.08} /> : <Plus />}
            </span>
            <span
              className={`cut-name ${topic.name ? '' : 'is-blank'}`}
              style={{ '--size': fitSize(topic.name, TOPIC) } as CSSProperties}
            >
              {typo(topic.name || `Тема ${index + 1}`)}
            </span>
            {silent && <span className="ed-topic-note">нет ответа</span>}
          </button>
        );
      })}
    </section>
  );
}
