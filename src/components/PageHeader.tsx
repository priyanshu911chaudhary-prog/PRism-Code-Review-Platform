import React from "react";

interface PageHeaderProps {
  title: string;
  description?: string;
  children?: React.ReactNode; // for actions
}

export function PageHeader({ title, description, children }: PageHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 min-w-0">
      <div className="min-w-0 [overflow-wrap:anywhere]">
        <h1 className="text-[1.8rem] sm:text-[2.1rem] font-semibold tracking-[-0.04em] leading-tight">
          {title}
        </h1>
        {description && (
          <p className="text-muted-foreground text-[15px] mt-1.5">
            {description}
          </p>
        )}
      </div>
      {children && <div className="flex items-center gap-2">{children}</div>}
    </div>
  );
}
