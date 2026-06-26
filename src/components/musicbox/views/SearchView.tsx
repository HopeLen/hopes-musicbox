"use client";

// Hope's Musicbox — Search view.
// Debounced search across songs, albums, artists, playlists.

import { useEffect, useState } from "react";
import { api } from "@/lib/api/client";
import { useUIStore } from "@/store/uiStore";
import { useAddToPlaylist } from "@/store/addToPlaylistStore";
import type { SongDTO, AlbumDTO, ArtistDTO, PlaylistDTO } from "@/lib/types";
import { SongRow } from "@/components/musicbox/SongRow";
import { AlbumCard } from "@/components/musicbox/AlbumCard";
import { PlaylistCard } from "@/components/musicbox/PlaylistCard";
import { SectionHeader, CardGrid, EmptyState } from "./shared";
import { Input } from "@/components/ui/input";
import { Search, Music2, Disc3, User2, ListMusic } from "lucide-react";

export function SearchView({ initialQuery }: { initialQuery: string }) {
  const go = useUIStore((s) => s.go);
  const [query, setQuery] = useState(initialQuery);
  const [songs, setSongs] = useState<SongDTO[]>([]);
  const [albums, setAlbums] = useState<AlbumDTO[]>([]);
  const [artists, setArtists] = useState<ArtistDTO[]>([]);
  const [playlists, setPlaylists] = useState<PlaylistDTO[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setSongs([]);
      setAlbums([]);
      setArtists([]);
      setPlaylists([]);
      setSearched(false);
      return;
    }
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const [s, a, ar, p] = await Promise.all([
          api.songs({ q, pageSize: 25 }),
          api.albums(q),
          api.artists(q),
          api.playlists(q),
        ]);
        setSongs(s.items);
        setAlbums(a.items);
        setArtists(ar.items);
        setPlaylists(p.items);
        setSearched(true);
      } finally {
        setLoading(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  const hasResults =
    songs.length + albums.length + artists.length + playlists.length > 0;

  return (
    <div className="mbx-fade-in space-y-8">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Songs, albums, artists, playlists"
          className="h-12 rounded-full bg-white/5 pl-10 pr-4 text-base"
        />
      </div>

      {loading && (
        <div className="py-20 text-center text-sm text-muted-foreground">
          Searching…
        </div>
      )}

      {!loading && !hasResults && searched && (
        <EmptyState
          icon={<Search className="h-8 w-8" />}
          title="No results"
          description={`Nothing matched “${query}”. Try a different search.`}
        />
      )}

      {!loading && !searched && !query && (
        <EmptyState
          icon={<Search className="h-8 w-8" />}
          title="What do you want to listen to?"
          description="Search across your entire library — songs, albums, artists and playlists."
        />
      )}

      {!loading && artists.length > 0 && (
        <section>
          <SectionHeader title="Artists" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {artists.map((a) => (
              <button
                key={a.id}
                onClick={() => go({ name: "artist", id: a.id })}
                className="flex flex-col items-center gap-3 rounded-lg bg-white/[0.03] p-4 text-center transition-colors hover:bg-white/[0.08]"
              >
                <div className="flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-primary/30 to-purple-950/50">
                  <User2 className="h-8 w-8 text-white/50" />
                </div>
                <div className="clamp-1 text-sm font-semibold">{a.name}</div>
                <div className="text-xs text-muted-foreground">Artist</div>
              </button>
            ))}
          </div>
        </section>
      )}

      {!loading && albums.length > 0 && (
        <section>
          <SectionHeader title="Albums" />
          <CardGrid>
            {albums.map((album) => (
              <AlbumCard
                key={album.id}
                album={album}
                onOpen={(a) => go({ name: "album", id: a.id })}
              />
            ))}
          </CardGrid>
        </section>
      )}

      {!loading && playlists.length > 0 && (
        <section>
          <SectionHeader title="Playlists" />
          <CardGrid>
            {playlists.map((playlist) => (
              <PlaylistCard
                key={playlist.id}
                playlist={playlist}
                onOpen={(p) => go({ name: "playlist", id: p.id })}
              />
            ))}
          </CardGrid>
        </section>
      )}

      {!loading && songs.length > 0 && (
        <section>
          <SectionHeader title="Songs" />
          <div className="rounded-lg bg-white/[0.02] p-2">
            {songs.map((song, i) => (
              <SongRow
                key={song.id}
                song={song}
                index={i + 1}
                queue={songs}
                onAddToPlaylist={(s) => useAddToPlaylist.getState().open(s)}
                canDelete={false}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
