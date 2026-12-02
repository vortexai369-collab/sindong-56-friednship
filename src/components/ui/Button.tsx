import React from 'react';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'ghost'
  | 'destructive'
  | 'destructive-outline';

export type ButtonSize = 'sm' | 'md';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[#18181B] hover:bg-zinc-800 text-white border border-transparent shadow-[0_8px_18px_-8px_rgba(24,24,27,0.45)]',
  secondary:
    'bg-white hover:bg-zinc-50 text-zinc-800 border border-black/[0.08] shadow-[0_4px_12px_-6px_rgba(0,0,0,0.06)]',
  ghost:
    'bg-transparent hover:bg-zinc-200/60 text-zinc-700 hover:text-zinc-950 border border-transparent',
  destructive:
    'bg-rose-600 hover:bg-rose-700 text-white border border-transparent shadow-[0_8px_18px_-8px_rgba(225,29,72,0.4)]',
  'destructive-outline':
    'bg-white hover:bg-rose-50 text-rose-700 border border-rose-200/80',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-9 px-3.5 text-[13px]',
  md: 'h-10 px-4 text-sm',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  type = 'button',
  className = '',
  children,
  ...rest
}) => {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl font-semibold transition-all duration-150 whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.985] ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
};
