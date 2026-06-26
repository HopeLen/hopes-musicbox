"use client";

// Hope's Musicbox — TagInput
// A reusable multi-value input (chips). Used for entering vocalist names, where
// a song can have several. Press Enter or comma to add; backspace on empty removes the last.

import { useState, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";
import { X } from "lucide-react";

interface Props {
  values: string[];
  onChange: (values: string[]) => void;
  placeholder?: string;
  suggestions?: string[];
  className?: string;
  id?: string;
}

export function TagInput({
  values,
  onChange,
  placeholder,
  suggestions = [],
  className,
  id,
}: Props) {
  const [draft, setDraft] = useState("");

  const add = (raw: string) => {
    const v = raw.trim();
    if (!v) return;
    if (values.some((x) => x.toLowerCase() === v.toLowerCase())) {
      setDraft("");
      return;
    }
    onChange([...values, v]);
    setDraft("");
  };

  const remove = (idx: number) => {
    onChange(values.filter((_, i) => i !== idx));
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      add(draft);
    } else if (e.key === "Backspace" && draft === "" && values.length > 0) {
      remove(values.length - 1);
    }
  };

  // Filter suggestions to those not already added and matching the draft.
  const visibleSuggestions = suggestions
    .filter((s) => !values.some((v) => v.toLowerCase() === s.toLowerCase()))
    .filter((s) =>
      draft ? s.toLowerCase().includes(draft.toLowerCase()) : true,
    )
    .slice(0, 5);

  return (
    <div
      className={cn(
        "rounded-md border border-input bg-background px-2 py-1.5",
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        {values.map((v, idx) => (
          <span
            key={`${v}-${idx}`}
            className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-xs font-medium text-primary"
          >
            {v}
            <button
              type="button"
              onClick={() => remove(idx)}
              className="rounded-full p-0.5 hover:bg-primary/25"
              aria-label={`Remove ${v}`}
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        <input
          id={id}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={() => draft && add(draft)}
          placeholder={values.length === 0 ? placeholder : ""}
          className="min-w-[120px] flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        />
      </div>
      {visibleSuggestions.length > 0 && draft && (
        <div className="mt-1 flex flex-wrap gap-1 border-t border-border/50 pt-1">
          {visibleSuggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => add(s)}
              className="rounded-full bg-white/5 px-2 py-0.5 text-xs text-muted-foreground hover:bg-white/10 hover:text-foreground"
            >
              + {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
