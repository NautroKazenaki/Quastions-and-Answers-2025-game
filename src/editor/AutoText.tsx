import type { CSSProperties } from 'react';

interface AutoTextProps {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder: string;
  max: number;
  className?: string;
  style?: CSSProperties;
  /** Разрешить переносы строк. */
  multiline?: boolean;
  autoFocus?: boolean;
  /** Метка для подсказок. */
  hint?: string;
}

/** Поле, которое растёт вместе с текстом и выглядит так же, как готовая надпись. */
export default function AutoText({
  value, onChange, label, placeholder, max, className = '', style, multiline, autoFocus, hint,
}: AutoTextProps) {
  const left = max - value.length;
  return (
    <span className={`auto ${className}`} style={style} data-hint={hint} data-value={value || placeholder}>
      <textarea
        rows={1}
        value={value}
        maxLength={max}
        placeholder={placeholder}
        aria-label={label}
        autoFocus={autoFocus}
        onChange={event => onChange(multiline ? event.target.value : event.target.value.replace(/\s*\n\s*/g, ' '))}
        onKeyDown={event => {
          if (event.key === 'Enter' && !multiline) {
            event.preventDefault();
            event.currentTarget.blur();
          }
        }}
      />
      {left <= max * 0.1 && (
        <span className="auto-left" role="status">{left > 0 ? `Ещё ${left}` : 'Больше не влезет'}</span>
      )}
    </span>
  );
}
