import type { MediaContent } from '@/types/game';

interface MediaDisplayProps {
  media: MediaContent | undefined;
  onError: () => void;
}

export default function MediaDisplay({ media, onError }: MediaDisplayProps) {
  if (!media || !media.src) return null;

  if (media.type === 'image') {
    return (
      <figure className="media" key={media.src}>
        <img src={media.src} alt="Иллюстрация к вопросу" onError={onError} />
      </figure>
    );
  }

  if (media.type === 'video') {
    return (
      <figure className="media" key={media.src}>
        <video src={media.src} controls tabIndex={0} onError={onError}>
          Ваш браузер не поддерживает видео.
        </video>
      </figure>
    );
  }

  return null;
}
