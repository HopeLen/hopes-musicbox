"use client";

// Hope's Musicbox (mobile preview) — Library screen with tabs.

import { useEffect, useState } from "react";
import { api } from "@/lib/api/client";
import { useMobileNav } from "@/store/mobileNavStore";
import { usePlayerStore } from "@/store/playerStore";
import { ArtworkImage } from "@/components/musicbox/ArtworkImage";
import type {
  SongDTO,
  AlbumDTO,
  ArtistDTO,
  PlaylistDTO,
  VocalistDTO,
} from "@/lib/types";
import { Disc3, User2, Mic2, ListMusic, Music2 } from "lucide-react";

type Tab = "albums" | "artists" | "vocalists" | "playlists" | "songs";

export function MobileLibraryScreen() {
  const push = useMobileNav((s) => s.push);
  const [tab, setTab] = useState<Tab>("albums");
  const [albums, setAlbums] = useState<AlbumDTO[]>([]);
  const [artists, setArtists] = useState<ArtistDTO[]>([]);
  const [vocalists, setVocalists] = useState<VocalistDTO[]>([]);
  const [playlists, setPlaylists] = useState<PlaylistDTO[]>([]);
  const [songs, setSongs] = useState<SongDTO[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.albums(),
      api.artists(),
      api.vocalists(),
      api.playlists(),
      api.songs({ pageSize: 200 }),
    ])
      .then(([a, ar, v, p, s]) => {
        setAlbums(a.items);
        setArtists(ar.items);
        setVocalists(v.items);
        setPlaylists(p.items);
        setSongs(s.items);
      })
      .finally(() => setLoading(false));
  }, []);

  const tabs: { key: Tab; label: string; icon: React.ReactNode }[] = [
    { key: "albums", label: "Albums", icon: <Disc3 className="h-3.5 w-3.5" /> },
    {
      key: "artists",
      label: "Artists",
      icon: <User2 className="h-3.5 w-3.5" />,
    },
    {
      key: "vocalists",
      label: "Vocalists",
      icon: <Mic2 className="h-3.5 w-3.5" />,
    },
    {
      key: "playlists",
      label: "Playlists",
      icon: <ListMusic className="h-3.5 w-3.5" />,
    },
    { key: "songs", label: "Songs", icon: <Music2 className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="px-4 pt-3">
      <h1 className="text-2xl font-bold tracking-tight">Your Library</h1>
      <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold transition-colors ${
              tab === t.key
                ? "bg-primary text-black"
                : "bg-white/[0.06] text-foreground"
            }`}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="mt-10 text-center text-sm text-muted-foreground">
          Loading…
        </div>
      ) : tab === "albums" ? (
        <div className="mt-4 grid grid-cols-2 gap-3">
          {albums.map((a) => (
            <div
              key={a.id}
              onClick={() => push({ name: "album", id: a.id })}
              className="cursor-pointer"
            >
              <ArtworkImage
                src={
                  a.imageUrl
                    ? `/api/artwork/${encodeURIComponent(a.imageUrl)}`
                    : null
                }
                alt={a.title}
                seed={a.id}
                className="aspect-square w-full"
                rounded="rounded-md"
              />
              <div className="clamp-1 mt-1.5 text-[13px] font-semibold">
                {a.title}
              </div>
              <div className="clamp-1 text-[11px] text-muted-foreground">
                {a.artist?.name}
              </div>
            </div>
          ))}
        </div>
      ) : tab === "artists" ? (
        <div className="mt-4 grid grid-cols-3 gap-3">
          {artists.map((a) => (
            <button
              key={a.id}
              onClick={() => push({ name: "artist", id: a.id })}
              className="flex flex-col items-center active:opacity-70"
            >
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-primary/40 to-purple-950/60">
                <span className="text-2xl font-bold text-white/80">
                  {a.name.charAt(0).toUpperCase()}
                </span>
              </div>
              <span className="clamp-1 mt-1.5 text-center text-[12px] font-semibold">
                {a.name}
              </span>
              <span className="text-[10px] text-muted-foreground">
                {a.songCount ?? 0} songs
              </span>
            </button>
          ))}
        </div>
      ) : tab === "vocalists" ? (
        <div className="mt-4 grid grid-cols-3 gap-3">
          {vocalists.length === 0 ? (
            <div className="col-span-3 py-10 text-center text-sm text-muted-foreground">
              No vocalists yet. Add some when editing a song.
            </div>
          ) : (
            vocalists.map((v) => (
              <button
                key={v.id}
                onClick={() => push({ name: "vocalist", id: v.id })}
                className="flex flex-col items-center active:opacity-70"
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
            ))
          )}
        </div>
      ) : tab === "playlists" ? (
        <div className="mt-4 grid grid-cols-2 gap-3">
          {playlists.map((p) => (
            <div
              key={p.id}
              onClick={() => push({ name: "playlist", id: p.id })}
              className="cursor-pointer"
            >
              <ArtworkImage
                src={
                  p.imageUrl
                    ? `/api/artwork/${encodeURIComponent(p.imageUrl)}`
                    : null
                }
                alt={p.name}
                seed={p.id}
                className="aspect-square w-full"
                rounded="rounded-md"
              />
              <div className="clamp-1 mt-1.5 text-[13px] font-semibold">
                {p.name}
              </div>
              <div className="clamp-1 text-[11px] text-muted-foreground">
                {p.songCount ?? 0} songs
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="mt-4 overflow-hidden rounded-lg bg-white/[0.03]">
          {songs.map((song, i) => (
            <MobileSongRow key={song.id} song={song} index={i} queue={songs} />
          ))}
        </div>
      )}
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
      <ArtworkImage
        src={
          song.album?.imageUrl
            ? `/api/artwork/${encodeURIComponent(song.album.imageUrl)}`
            : null
        }
        alt={song.title}
        seed={song.id}
        className="h-12 w-12 shrink-0"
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
