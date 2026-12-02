import React, { useEffect, useRef, useState } from 'react';

// 5x7 crisp LED dot-matrix font patterns for digits 0-9
const DIGIT_PATTERNS: Record<string, string[]> = {
  '0': [
    '.XXX.',
    'X...X',
    'X..XX',
    'X.X.X',
    'XX..X',
    'X...X',
    '.XXX.',
  ],
  '1': [
    '..X..',
    '.XX..',
    '..X..',
    '..X..',
    '..X..',
    '..X..',
    '.XXX.',
  ],
  '2': [
    '.XXX.',
    'X...X',
    '....X',
    '..XX.',
    '.X...',
    'X....',
    'XXXXX',
  ],
  '3': [
    '.XXX.',
    'X...X',
    '....X',
    '..XX.',
    '....X',
    'X...X',
    '.XXX.',
  ],
  '4': [
    '...X.',
    '..XX.',
    '.X.X.',
    'X..X.',
    'XXXXX',
    '...X.',
    '...X.',
  ],
  '5': [
    'XXXXX',
    'X....',
    'XXXX.',
    '....X',
    '....X',
    'X...X',
    '.XXX.',
  ],
  '6': [
    '.XXX.',
    'X....',
    'XXXX.',
    'X...X',
    'X...X',
    'X...X',
    '.XXX.',
  ],
  '7': [
    'XXXXX',
    '....X',
    '...X.',
    '..X..',
    '.X...',
    '.X...',
    '.X...',
  ],
  '8': [
    '.XXX.',
    'X...X',
    'X...X',
    '.XXX.',
    'X...X',
    'X...X',
    '.XXX.',
  ],
  '9': [
    '.XXX.',
    'X...X',
    'X...X',
    '.XXXX',
    '....X',
    '...X.',
    '.XX..',
  ],
};

interface DotMatrixNumberProps {
  value: number;
  suffix?: string;
  size?: 'sm' | 'md';
  animateDelayMs?: number;
  ariaLabel?: string;
}

export const DotMatrixNumber: React.FC<DotMatrixNumberProps> = ({
  value,
  suffix,
  size = 'md',
  animateDelayMs = 260,
  ariaLabel,
}) => {
  const safeTarget = Math.max(0, Math.round(value));
  const [displayValue, setDisplayValue] = useState(0);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setDisplayValue(safeTarget);
      return;
    }

    let timeoutId: number | null = null;
    const duration = 900;

    timeoutId = window.setTimeout(() => {
      const startTime = performance.now();
      const tick = (now: number) => {
        const elapsed = now - startTime;
        const progress = Math.min(1, elapsed / duration);
        // Expo out curve matching cubic-bezier(0.16, 1, 0.3, 1)
        const eased = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
        setDisplayValue(Math.round(eased * safeTarget));
        if (progress < 1) {
          rafRef.current = requestAnimationFrame(tick);
        }
      };
      rafRef.current = requestAnimationFrame(tick);
    }, animateDelayMs);

    return () => {
      if (timeoutId !== null) window.clearTimeout(timeoutId);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [safeTarget, animateDelayMs]);

  const chars = String(displayValue).split('');
  const colsPerDigit = 5;
  const rows = 7;
  const gapCols = 1;
  const step = 9.5;
  const radius = 3.2;

  const totalCols = chars.length * colsPerDigit + Math.max(0, chars.length - 1) * gapCols;
  const svgWidth = totalCols * step + 2;
  const svgHeight = rows * step + 2;

  return (
    <div
      className="inline-flex items-end gap-2 select-none"
      aria-label={ariaLabel || `${safeTarget}${suffix || ''}`}
    >
      <svg
        width={svgWidth}
        height={svgHeight}
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        className={
          size === 'sm'
            ? 'h-[42px] sm:h-[46px] w-auto overflow-visible'
            : 'h-[58px] sm:h-[64px] w-auto overflow-visible'
        }
        role="img"
        aria-hidden="true"
      >
        {chars.map((char, charIdx) => {
          const grid = DIGIT_PATTERNS[char] || DIGIT_PATTERNS['0'];
          const colOffset = charIdx * (colsPerDigit + gapCols);
          return grid.map((rowStr, rIdx) =>
            rowStr.split('').map((cell, cIdx) => {
              const active = cell === 'X';
              const cx = (colOffset + cIdx) * step + step / 2 + 1;
              const cy = rIdx * step + step / 2 + 1;
              return (
                <circle
                  key={`${charIdx}-${rIdx}-${cIdx}`}
                  cx={cx}
                  cy={cy}
                  r={active ? radius : radius * 0.62}
                  fill="#FFFFFF"
                  fillOpacity={active ? 0.98 : 0.14}
                />
              );
            })
          );
        })}
      </svg>
      {suffix && (
        <span className="text-base font-semibold text-white/90 pb-1.5 leading-none">
          {suffix}
        </span>
      )}
    </div>
  );
};

interface EqualizerBarsProps {
  bars?: number[];
  count?: number;
}

export const EqualizerBars: React.FC<EqualizerBarsProps> = ({ bars, count = 24 }) => {
  const safeBars =
    bars && bars.length > 0
      ? bars
      : Array.from({ length: count }, (_, idx) => {
          const wave = Math.sin(idx * 0.58) * 26 + Math.cos(idx * 1.15) * 16 + 52;
          return Math.round(Math.max(20, Math.min(96, wave)));
        });
  return (
    <div
      className="flex items-end justify-between gap-[3px] h-7 w-full pt-2 pointer-events-none select-none"
      aria-hidden="true"
    >
      {safeBars.map((pct, idx) => {
        const clamped = Math.max(18, Math.min(100, pct));
        return (
          <span
            key={idx}
            className="flex-1 rounded-full bg-white/30"
            style={{
              height: `${clamped}%`,
              opacity: 0.24 + (clamped / 100) * 0.45,
            }}
          />
        );
      })}
    </div>
  );
};
