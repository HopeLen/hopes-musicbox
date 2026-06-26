"use client";

// Hope's Musicbox (mobile preview) — Fake status bar.

export function MobileStatusBar() {
  const now = new Date();
  const time = `${now.getHours()}:${String(now.getMinutes()).padStart(2, "0")}`;
  return (
    <div className="absolute left-0 right-0 top-0 z-20 flex h-7 items-center justify-between px-7 text-xs font-semibold text-foreground/90">
      <span className="tabular-nums">{time}</span>
      <div className="flex items-center gap-1">
        {/* signal */}
        <svg width="16" height="10" viewBox="0 0 16 10" fill="currentColor">
          <rect x="0" y="7" width="3" height="3" rx="0.5" />
          <rect x="4" y="5" width="3" height="5" rx="0.5" />
          <rect x="8" y="3" width="3" height="7" rx="0.5" />
          <rect x="12" y="0" width="3" height="10" rx="0.5" />
        </svg>
        {/* wifi */}
        <svg width="14" height="10" viewBox="0 0 14 10" fill="currentColor">
          <path d="M7 0C4.2 0 1.7 1 0 2.6l1.2 1.2C2.6 2.5 4.7 1.7 7 1.7s4.4.8 5.8 2.1L14 2.6C12.3 1 9.8 0 7 0z" />
          <path d="M7 3.3c-1.9 0-3.6.7-4.9 1.8L3.3 6.3c1-.9 2.3-1.4 3.7-1.4s2.7.5 3.7 1.4l1.2-1.2C10.6 4 8.9 3.3 7 3.3z" />
          <circle cx="7" cy="8.5" r="1.5" />
        </svg>
        {/* battery */}
        <div className="ml-1 flex h-[10px] w-[22px] items-center rounded-[3px] border border-foreground/60 p-[1px]">
          <div className="h-full w-[80%] rounded-[1px] bg-foreground/80" />
        </div>
      </div>
    </div>
  );
}
