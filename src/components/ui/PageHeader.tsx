import React from 'react';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({ title, subtitle, actions }) => {
  return (
    <div className="bento-card px-5 py-4 sm:px-6 sm:py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 print:border-0 print:px-0 print:py-2">
      <div className="min-w-0">
        <h2 className="text-lg sm:text-xl font-bold text-zinc-900 tracking-[-0.02em] leading-7">
          {title}
        </h2>
        {subtitle && <p className="text-[13px] text-zinc-500 mt-0.5 leading-5">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
};
