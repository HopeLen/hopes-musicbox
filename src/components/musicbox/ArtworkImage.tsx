"use client";

// Hope's Musicbox — Artwork image with gradient fallback when no cover art exists.

import { useState } from "react";
import { cn } from "@/lib/utils";
import { pickGradient } from "@/lib/api/artwork";
import { Music2 } from "lucide-react";

interface Props {
  src: string | null | undefined;
  alt: string;
  seed: string;
  className?: string;
  rounded?: string;
  iconClassName?: string;
}

export function ArtworkImage({
  src,
  alt,
  seed,
  className,
  rounded = "rounded-md",
  iconClassName,
}: Props) {
  const [errored, setErrored] = useState(false);
  const showFallback = !src || errored;

  if (showFallback) {
    return (
      <div
        className={cn(
          "relative flex items-center justify-center bg-gradient-to-br",
          pickGradient(seed),
          rounded,
          className,
        )}
      >
        <Music2 className={cn("h-1/3 w-1/3 text-white/40", iconClassName)} />
      </div>
    );
  }
  return (
    <img
      src={src as string}
      alt={alt}
      loading="lazy"
      onError={() => setErrored(true)}
      className={cn("object-cover", rounded, className)}
    />
  );
}
