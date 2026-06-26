"use client";

// Hope's Musicbox (mobile preview) — Search screen.

import { useEffect, useState } from "react";
import { api } from "@/lib/api/client";
import { useMobileNav } from "@/store/mobileNavStore";
import { usePlayerStore } from "@/store/playerStore";
import { ArtworkImage } from "@/components/musicbox/ArtworkImage";
import type { SongDTO, AlbumDTO, ArtistDTO, PlaylistDTO } from "@/lib/types";
import { Search as SearchIcon } from "lucide-react";

export function MobileSearchScreen() {
  const push = useMobileNav((s) => s.push);
  const [q, setQ] = useState("");
  const [songs, setSongs] = useState<SongDTO[]>([]);
  const [albums, setAlbums] = useState<AlbumDTO[]>([]);
  const [artists, setArtists] = useState<ArtistDTO[]>([]);
  const [playlists, setPlaylists] = useState<PlaylistDTO[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const query = q.trim();
    if (!query) {
      setSongs([]);
      setAlbums([]);
      setArtists([]);
      setPlaylists([]);
      return;
    }
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const [s, a, ar, p] = await Promise.all([
          api.songs({ q: query, pageSize: 25 }),
          api.albums(query),
          api.artists(query),
          api.playlists(query),
        ]);
        setSongs(s.items);
        setAlbums(a.items);
        setArtists(ar.items);
        setPlaylists(p.items);
      } finally {
        setLoading(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  const has =
    songs.length + albums.length + artists.length + playlists.length > 0;

  return (
    <div className="px-4 pt-3">
      <div className="flex items-center gap-2 rounded-full bg-white/5 px-4 py-2.5">
        <SearchIcon className="h-4 w-4 text-muted-foreground" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Songs, albums, artists, vocalists"
          className="flex-1 bg-transparent text-[15px] text-foreground outline-none placeholder:text-muted-foreground"
          autoFocus
        />
      </div>

      {loading && (
        <div className="mt-8 text-center text-sm text-muted-foreground">
          Searching…
        </div>
      )}

      {!loading && !has && q.trim() && (
        <div className="mt-16 text-center text-sm text-muted-foreground">
          No results for "{q}".
        </div>
      )}
      {!loading && !has && !q.trim() && (
        <div className="mt-16 text-center text-sm text-muted-foreground">
          What do you want to listen to?
        </div>
      )}

      {artists.length > 0 && (
        <Section title="Artists">
          <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
            {artists.map((a) => (
              <button
                key={a.id}
                onClick={() => push({ name: "artist", id: a.id })}
                className="flex w-24 shrink-0 flex-col items-center active:opacity-70"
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
                  Artist
                </span>
              </button>
            ))}
          </div>
        </Section>
      )}

      {albums.length > 0 && (
        <Section title="Albums">
          <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
            {albums.map((a) => (
              <div
                key={a.id}
                className="w-36 shrink-0"
                onClick={() => push({ name: "album", id: a.id })}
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
        </Section>
      )}

      {playlists.length > 0 && (
        <Section title="Playlists">
          <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
            {playlists.map((p) => (
              <div
                key={p.id}
                className="w-36 shrink-0"
                onClick={() => push({ name: "playlist", id: p.id })}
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
        </Section>
      )}

      {songs.length > 0 && (
        <Section title="Songs">
          <div className="overflow-hidden rounded-lg bg-white/[0.03]">
            {songs.map((song, i) => (
              <SongSearchRow
                key={song.id}
                song={song}
                index={i}
                queue={songs}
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

function SongSearchRow({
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
  const isCurrent = currentSong?.id === song.id;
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
    </button>
  );
}
