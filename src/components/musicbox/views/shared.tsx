"use client";

// Hope's Musicbox — Small shared layout primitives for the views.

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export function SectionHeader({
  title,
  action,
  onAction,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <div className="mb-4 flex items-end justify-between gap-2">
      <h2 className="text-xl font-bold tracking-tight sm:text-2xl">{title}</h2>
      {action && (
        <Button
          variant="link"
          size="sm"
          className="text-xs text-muted-foreground"
          onClick={onAction}
        >
          {action}
        </Button>
      )}
    </div>
  );
}

export function CardGrid({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-20 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white/5 text-muted-foreground">
        {icon}
      </div>
      <div className="text-lg font-semibold">{title}</div>
      {description && (
        <div className="max-w-sm text-sm text-muted-foreground">
          {description}
        </div>
      )}
    </div>
  );
}

export function LoadingGrid({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="animate-pulse rounded-lg bg-white/[0.03] p-4">
          <div className="mb-3 aspect-square w-full rounded-md bg-white/5" />
          <div className="mb-2 h-3 w-3/4 rounded bg-white/5" />
          <div className="h-2 w-1/2 rounded bg-white/5" />
        </div>
      ))}
    </div>
  );
}
