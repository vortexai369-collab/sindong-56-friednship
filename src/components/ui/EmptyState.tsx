import React from 'react';
import { Button } from './Button';

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  secondaryActionLabel,
  onSecondaryAction,
}) => {
  return (
    <div className="bento-card px-6 py-14 text-center space-y-4">
      {icon && (
        <div className="w-12 h-12 rounded-2xl bg-[#F5F6F8] border border-black/[0.05] text-zinc-700 flex items-center justify-center mx-auto">
          {icon}
        </div>
      )}
      <div className="space-y-1.5 max-w-md mx-auto">
        <h2 className="text-base font-bold text-zinc-900 tracking-[-0.015em]">{title}</h2>
        <p className="text-sm text-zinc-500 leading-relaxed">{description}</p>
      </div>
      {(actionLabel || secondaryActionLabel) && (
        <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
          {actionLabel && onAction && (
            <Button variant="primary" size="sm" onClick={onAction}>
              {actionLabel}
            </Button>
          )}
          {secondaryActionLabel && onSecondaryAction && (
            <Button variant="secondary" size="sm" onClick={onSecondaryAction}>
              {secondaryActionLabel}
            </Button>
          )}
        </div>
      )}
    </div>
  );
};
