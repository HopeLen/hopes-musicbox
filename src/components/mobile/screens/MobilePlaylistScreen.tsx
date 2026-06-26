"use client";

// Hope's Musicbox (mobile preview) — Playlist detail screen.

import { useEffect, useState } from "react";
import { api } from "@/lib/api/client";
import { usePlayerStore } from "@/store/playerStore";
import { ArtworkImage } from "@/components/musicbox/ArtworkImage";
import type { PlaylistWithSongsDTO, SongDTO } from "@/lib/types";
import { Play, Pause } from "lucide-react";

export function MobilePlaylistScreen({ id }: { id: string }) {
  const [playlist, setPlaylist] = useState<PlaylistWithSongsDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const playQueue = usePlayerStore((s) => s.playQueue);
  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const currentSong = usePlayerStore((s) => s.currentSong);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const queue = usePlayerStore((s) => s.queue);

  useEffect(() => {
    api
      .playlist(id)
      .then(setPlaylist)
      .finally(() => setLoading(false));
  }, [id]);

  if (loading)
    return (
      <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
        Loading…
      </div>
    );
  if (!playlist)
    return (
      <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
        Not found
      </div>
    );

  const songs = playlist.songs.map((t) => t.song);
  const isPlayingThis =
    songs.some((s) => s.id === currentSong?.id) &&
    queue.length === songs.length &&
    isPlaying;

  const handlePlay = () => {
    if (
      songs.some((s) => s.id === currentSong?.id) &&
      queue.length === songs.length
    )
      togglePlay();
    else if (songs[0]) playQueue(songs, 0);
  };

  return (
    <div className="px-4 pt-4">
      <ArtworkImage
        src={
          playlist.imageUrl
            ? `/api/artwork/${encodeURIComponent(playlist.imageUrl)}`
            : null
        }
        alt={playlist.name}
        seed={playlist.id}
        className="mx-auto h-48 w-48"
        rounded="rounded-lg"
      />
      <div className="mt-4 text-center text-[11px] font-bold uppercase tracking-widest text-primary">
        Playlist
      </div>
      <h1 className="mt-1 text-center text-2xl font-bold">{playlist.name}</h1>
      {playlist.description && (
        <p className="mt-1 text-center text-[13px] text-muted-foreground">
          {playlist.description}
        </p>
      )}
      <p className="mt-1 text-center text-[13px] text-muted-foreground">
        {songs.length} song{songs.length !== 1 ? "s" : ""}
      </p>
      <button
        onClick={handlePlay}
        disabled={songs.length === 0}
        className="mx-auto mt-4 flex items-center gap-2 rounded-full bg-primary px-7 py-2.5 text-[15px] font-bold text-black active:opacity-80 disabled:opacity-40"
      >
        {isPlayingThis ? (
          <Pause className="h-5 w-5 fill-current" />
        ) : (
          <Play className="h-5 w-5 translate-x-[1px] fill-current" />
        )}
        {isPlayingThis ? "Pause" : "Play"}
      </button>

      <div className="mt-6 overflow-hidden rounded-lg bg-white/[0.03]">
        {songs.length === 0 ? (
          <div className="py-10 text-center text-sm text-muted-foreground">
            This playlist is empty.
          </div>
        ) : (
          songs.map((song, i) => (
            <MobileSongRow key={song.id} song={song} index={i} queue={songs} />
          ))
        )}
      </div>
    </div>
  );
}

function MobileSongRow({
  song,
  index,
  queue,
}: {
  song: SongDTO;
  index: number;
  queue: SongDTO[];
}) {
  const playSong = usePlayerStore((s) => s.playSong);
  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const currentSong = usePlayerStore((s) => s.currentSong);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const isCurrent = currentSong?.id === song.id;
  const playingNow = isCurrent && isPlaying;
  return (
    <button
      onClick={() => (isCurrent ? togglePlay() : playSong(song, queue))}
      className={`flex w-full items-center gap-3 px-3 py-2 text-left active:bg-white/5 ${isCurrent ? "bg-primary/10" : ""}`}
    >
      <span className="w-5 text-center text-[12px] tabular-nums text-muted-foreground">
        {playingNow ? (
          <span className="flex items-end justify-center gap-[2px]">
            <span className="eq-bar" />
            <span className="eq-bar" />
            <span className="eq-bar" />
          </span>
        ) : (
          index + 1
        )}
      </span>
      <div className="min-w-0 flex-1">
        <div
          className={`clamp-1 text-[14px] font-semibold ${isCurrent ? "text-primary" : ""}`}
        >
          {song.title}
        </div>
        <div className="clamp-1 text-[11px] text-muted-foreground">
          {song.artist?.name ?? "Unknown"}
          {song.vocalists && song.vocalists.length > 0
            ? ` · vox: ${song.vocalists.map((v) => v.name).join(", ")}`
            : ""}
        </div>
      </div>
      <span className="text-[11px] tabular-nums text-muted-foreground">
        {Math.floor(song.duration / 60)}:
        {String(song.duration % 60).padStart(2, "0")}
      </span>
    </button>
  );
}
