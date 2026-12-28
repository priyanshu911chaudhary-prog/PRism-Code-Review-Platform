import React from "react";

interface PageHeaderProps {
  title: string;
  icon: React.ReactNode;
  description?: string;
  children?: React.ReactNode; // for actions
}

export function PageHeader({
  title,
  description,
  children,
  icon,
}: PageHeaderProps) {
  return (
    <div className="workspace-heading flex flex-col lg:flex-row lg:items-center justify-between gap-4 min-w-0">
      <div className="flex items-center gap-4 min-w-0">
        <span className="workspace-emblem" aria-hidden>
          {icon}
        </span>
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
      </div>
      {children && <div className="flex items-center gap-2">{children}</div>}
    </div>
  );
}
