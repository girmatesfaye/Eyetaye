import type { ReactNode } from "react";

interface CreatorWorkspacePageHeaderProps {
  title: string;
  description?: string;
  action?: ReactNode;
}

export function CreatorWorkspacePageHeader({
  title,
  description,
  action,
}: CreatorWorkspacePageHeaderProps) {
  return (
    <header className="flex flex-col gap-4 border-b border-surface-border pb-6 sm:flex-row sm:items-end sm:justify-between">
      <hgroup className="space-y-1">
        <h1 className="text-3xl font-bold text-copy-primary">{title}</h1>
        {description ? (
          <p className="max-w-2xl text-sm leading-6 text-copy-secondary">{description}</p>
        ) : null}
      </hgroup>
      {action}
    </header>
  );
}
