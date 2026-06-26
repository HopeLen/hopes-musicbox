"use client";

// Hope's Musicbox (mobile preview) — Home screen.

import { useEffect, useState } from "react";
import { api } from "@/lib/api/client";
import { usePlayerStore } from "@/store/playerStore";
import { useMobileNav } from "@/store/mobileNavStore";
import { ArtworkImage } from "@/components/musicbox/ArtworkImage";
import type { SongDTO, AlbumDTO, PlaylistDTO, VocalistDTO } from "@/lib/types";
import { Play } from "lucide-react";

type Stats = Awaited<ReturnType<typeof api.stats>>;

function greeting(): string {
  const h = new Date().getHours();
  if (h < 5) return "Good night";
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

export function MobileHomeScreen() {
  const playSong = usePlayerStore((s) => s.playSong);
  const push = useMobileNav((s) => s.push);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .stats()
      .then(setStats)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
        Loading…
      </div>
    );
  }
  if (!stats) return null;

  const playAlbum = async (album: AlbumDTO) => {
    const a = await api.album(album.id);
    const songs = a.songs.map((t) => t.song);
    if (songs[0]) playSong(songs[0], songs);
  };
  const playPlaylist = async (p: PlaylistDTO) => {
    const pl = await api.playlist(p.id);
    const songs = pl.songs.map((t) => t.song);
    if (songs[0]) playSong(songs[0], songs);
  };

  return (
    <div className="px-4 pt-3">
      <h1 className="text-2xl font-bold tracking-tight">{greeting()}</h1>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {(
          [
            ["songs", stats.counts.songs],
            ["albums", stats.counts.albums],
            ["vocalists", stats.counts.vocalists],
            ["playlists", stats.counts.playlists],
          ] as const
        ).map(([label, value]) => (
          <div
            key={label}
            className="flex items-center gap-1 rounded-full bg-white/5 px-2.5 py-1 text-[11px]"
          >
            <span className="font-bold tabular-nums text-foreground">
              {value}
            </span>
            <span className="text-muted-foreground">{label}</span>
          </div>
        ))}
      </div>

      {stats.topSongs.length > 0 && (
        <Section title="Top played">
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
            {stats.topSongs.slice(0, 6).map((song: SongDTO) => (
              <button
                key={song.id}
                onClick={() => playSong(song, [song])}
                className="flex w-52 shrink-0 items-center gap-2.5 rounded-lg bg-white/[0.04] p-2 text-left active:bg-white/10"
              >
                <ArtworkImage
                  src={
                    song.album?.imageUrl
                      ? `/api/artwork/${encodeURIComponent(song.album.imageUrl)}`
                      : null
                  }
                  alt={song.title}
                  seed={song.id}
                  className="h-14 w-14 shrink-0"
                  rounded="rounded-md"
                />
                <span className="clamp-1 flex-1 text-[13px] font-semibold">
                  {song.title}
                </span>
              </button>
            ))}
          </div>
        </Section>
      )}

      {stats.topVocalists && stats.topVocalists.length > 0 && (
        <Section title="Top vocalists">
          <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
            {stats.topVocalists.slice(0, 6).map((v: VocalistDTO) => (
              <button
                key={v.id}
                onClick={() => push({ name: "vocalist", id: v.id })}
                className="flex w-24 shrink-0 flex-col items-center active:opacity-70"
              >
                <div className="flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-primary/40 to-purple-950/60">
                  <span className="text-2xl font-bold text-white/80">
                    {v.name.charAt(0).toUpperCase()}
                  </span>
                </div>
                <span className="clamp-1 mt-1.5 text-center text-[12px] font-semibold">
                  {v.name}
                </span>
                <span className="text-[10px] text-muted-foreground">
                  {v.songCount ?? 0} songs
                </span>
              </button>
            ))}
          </div>
        </Section>
      )}

      {stats.recentAlbums.length > 0 && (
        <Section title="Recently added">
          <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
            {stats.recentAlbums.map((album: AlbumDTO) => (
              <div key={album.id} className="w-36 shrink-0">
                <AlbumTile
                  album={album}
                  onOpen={() => push({ name: "album", id: album.id })}
                  onPlay={() => playAlbum(album)}
                />
              </div>
            ))}
          </div>
        </Section>
      )}

      {stats.recentPlaylists.length > 0 && (
        <Section title="Your playlists">
          <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
            {stats.recentPlaylists.map((p: PlaylistDTO) => (
              <div key={p.id} className="w-36 shrink-0">
                <PlaylistTile
                  playlist={p}
                  onOpen={() => push({ name: "playlist", id: p.id })}
                  onPlay={() => playPlaylist(p)}
                />
              </div>
            ))}
          </div>
        </Section>
      )}

      {stats.recentSongs.length > 0 && (
        <Section title="Recent songs">
          <div className="overflow-hidden rounded-lg bg-white/[0.03]">
            {stats.recentSongs.map((song: SongDTO, i: number) => (
              <SongMiniRow
                key={song.id}
                song={song}
                index={i}
                queue={stats.recentSongs}
              />
            ))}
          </div>
        </Section>
      )}
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-6">
      <h2 className="mb-2 text-lg font-bold">{title}</h2>
      {children}
    </section>
  );
}

function AlbumTile({
  album,
  onOpen,
  onPlay,
}: {
  album: AlbumDTO;
  onOpen: () => void;
  onPlay: () => void;
}) {
  return (
    <div
      onClick={onOpen}
      className="cursor-pointer rounded-lg bg-white/[0.03] p-2 active:bg-white/[0.08]"
    >
      <div className="relative mb-2 aspect-square w-full">
        <ArtworkImage
          src={
            album.imageUrl
              ? `/api/artwork/${encodeURIComponent(album.imageUrl)}`
              : null
          }
          alt={album.title}
          seed={album.id}
          className="h-full w-full"
          rounded="rounded-md"
        />
        <button
          onClick={(e) => {
            e.stopPropagation();
            onPlay();
          }}
          className="absolute bottom-1.5 right-1.5 flex h-9 w-9 items-center justify-center rounded-full bg-primary text-black shadow-lg"
        >
          <Play className="h-4 w-4 translate-x-[1px] fill-current" />
        </button>
      </div>
      <div className="clamp-1 text-[13px] font-semibold">{album.title}</div>
      <div className="clamp-1 text-[11px] text-muted-foreground">
        {album.artist?.name ?? "Unknown"}
      </div>
    </div>
  );
}

function PlaylistTile({
  playlist,
  onOpen,
  onPlay,
}: {
  playlist: PlaylistDTO;
  onOpen: () => void;
  onPlay: () => void;
}) {
  return (
    <div
      onClick={onOpen}
      className="cursor-pointer rounded-lg bg-white/[0.03] p-2 active:bg-white/[0.08]"
    >
      <div className="relative mb-2 aspect-square w-full">
        <ArtworkImage
          src={
            playlist.imageUrl
              ? `/api/artwork/${encodeURIComponent(playlist.imageUrl)}`
              : null
          }
          alt={playlist.name}
          seed={playlist.id}
          className="h-full w-full"
          rounded="rounded-md"
        />
        <button
          onClick={(e) => {
            e.stopPropagation();
            onPlay();
          }}
          className="absolute bottom-1.5 right-1.5 flex h-9 w-9 items-center justify-center rounded-full bg-primary text-black shadow-lg"
        >
          <Play className="h-4 w-4 translate-x-[1px] fill-current" />
        </button>
      </div>
      <div className="clamp-1 text-[13px] font-semibold">{playlist.name}</div>
      <div className="clamp-1 text-[11px] text-muted-foreground">
        {playlist.songCount ?? 0} songs
      </div>
    </div>
  );
}

function SongMiniRow({
  song,
  index,
  queue,
}: {
  song: SongDTO;
  index: number;
  queue: SongDTO[];
}) {
  const currentSong = usePlayerStore((s) => s.currentSong);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const playSong = usePlayerStore((s) => s.playSong);
  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const isCurrent = currentSong?.id === song.id;
  const playingNow = isCurrent && isPlaying;

  return (
    <button
      onClick={() => (isCurrent ? togglePlay() : playSong(song, queue))}
      className="flex w-full items-center gap-3 px-3 py-2 text-left active:bg-white/5"
    >
      <ArtworkImage
        src={
          song.album?.imageUrl
            ? `/api/artwork/${encodeURIComponent(song.album.imageUrl)}`
            : null
        }
        alt={song.title}
        seed={song.id}
        className="h-11 w-11 shrink-0"
        rounded="rounded-md"
      />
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
      {playingNow ? (
        <span className="flex items-end gap-[2px]">
          <span className="eq-bar" />
          <span className="eq-bar" />
          <span className="eq-bar" />
        </span>
      ) : (
        <span className="text-[11px] tabular-nums text-muted-foreground">
          {Math.floor(song.duration / 60)}:
          {String(song.duration % 60).padStart(2, "0")}
        </span>
      )}
    </button>
  );
}
