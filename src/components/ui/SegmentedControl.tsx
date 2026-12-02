import React from 'react';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
  badge?: string | number;
}

interface SegmentedControlProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
  className?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  className = '',
}: SegmentedControlProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`inline-flex flex-wrap items-center gap-1 p-1 bg-[#EFEFF2] border border-black/[0.04] rounded-2xl ${className}`}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={`inline-flex items-center gap-1.5 h-8.5 px-3.5 rounded-xl text-[13px] transition-all duration-150 whitespace-nowrap cursor-pointer ${
              active
                ? 'bg-white text-zinc-950 font-semibold shadow-[0_4px_12px_-4px_rgba(0,0,0,0.12)] border border-black/[0.04]'
                : 'text-zinc-600 font-medium hover:text-zinc-950 border border-transparent'
            }`}
          >
            {opt.icon}
            <span>{opt.label}</span>
            {opt.badge !== undefined && (
              <span className="text-xs tabular-nums text-zinc-500">({opt.badge})</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
