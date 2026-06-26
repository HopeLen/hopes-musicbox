"use client";

// Hope's Musicbox (mobile preview) — Bottom tab bar.

import { cn } from "@/lib/utils";
import type { MobileTab } from "@/store/mobileNavStore";
import type { LucideIcon } from "lucide-react";

interface Props {
  tab: MobileTab;
  onTab: (t: MobileTab) => void;
  tabs: { key: MobileTab; label: string; icon: LucideIcon }[];
}

export function MobileTabBar({ tab, onTab, tabs }: Props) {
  return (
    <div className="absolute bottom-0 left-0 right-0 z-20 flex h-14 items-stretch border-t border-white/10 bg-[#17131f] pb-1">
      {tabs.map((t) => {
        const Icon = t.icon;
        const active = tab === t.key;
        return (
          <button
            key={t.key}
            onClick={() => onTab(t.key)}
            className={cn(
              "flex flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors",
              active ? "text-primary" : "text-muted-foreground",
            )}
          >
            <Icon className="h-5 w-5" strokeWidth={active ? 2.5 : 2} />
            <span>{t.label}</span>
          </button>
        );
      })}
    </div>
  );
}
