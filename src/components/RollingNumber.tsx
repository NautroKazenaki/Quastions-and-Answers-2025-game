interface RollingNumberProps {
  value: number;
  className?: string;
}

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

/** Счёт, цифры которого прокручиваются, как в механическом табло. */
export default function RollingNumber({ value, className = '' }: RollingNumberProps) {
  const digits = String(Math.abs(value)).split('');
  return (
    <span className={`rolling ${className}`}>
      <span className="sr-only">{value}</span>
      <span aria-hidden="true" className="rolling-row">
        {value < 0 && <span className="rolling-sign">−</span>}
        {digits.map((digit, i) => (
          <span className="rolling-cell" key={digits.length - i}>
            <span className="rolling-strip" style={{ transform: `translateY(${Number(digit) * -10}%)` }}>
              {DIGITS.map(d => (
                <span key={d}>{d}</span>
              ))}
            </span>
          </span>
        ))}
      </span>
    </span>
  );
}
