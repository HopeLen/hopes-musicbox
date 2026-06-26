"use client";

// Hope's Musicbox — Home view.
// Greeting + stats + recently added albums/playlists + top played songs.

import { useEffect, useState } from "react";
import { api } from "@/lib/api/client";
import { useUIStore } from "@/store/uiStore";
import { usePlayerStore } from "@/store/playerStore";
import { useAuthStore } from "@/store/authStore";
import type { SongDTO, AlbumDTO, PlaylistDTO, VocalistDTO } from "@/lib/types";
import { AlbumCard } from "@/components/musicbox/AlbumCard";
import { PlaylistCard } from "@/components/musicbox/PlaylistCard";
import { SongRow } from "@/components/musicbox/SongRow";
import { SectionHeader, CardGrid, LoadingGrid, EmptyState } from "./shared";
import { UploadDialog } from "@/components/musicbox/UploadDialog";
import { YouTubeImportDialog } from "@/components/musicbox/YouTubeImportDialog";
import { useAddToPlaylist } from "@/store/addToPlaylistStore";
import { songArtwork } from "@/lib/api/artwork";
import { ArtworkImage } from "@/components/musicbox/ArtworkImage";
import { Button } from "@/components/ui/button";
import { Upload, Youtube, Music2, Sparkles, Mic2 } from "lucide-react";

type Stats = Awaited<ReturnType<typeof api.stats>>;

function greeting(): string {
  const h = new Date().getHours();
  if (h < 5) return "Good night";
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

export function HomeView() {
  const go = useUIStore((s) => s.go);
  const playSong = usePlayerStore((s) => s.playSong);
  const authStatus = useAuthStore((s) => s.status);

  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [ytOpen, setYtOpen] = useState(false);

  useEffect(() => {
    api
      .stats()
      .then(setStats)
      .finally(() => setLoading(false));
  }, []);

  const playAlbum = async (album: AlbumDTO) => {
    const a = await api.album(album.id);
    const songs = a.songs.map((t) => t.song);
    if (songs[0]) playSong(songs[0], songs);
  };

  const playPlaylist = async (playlist: PlaylistDTO) => {
    const p = await api.playlist(playlist.id);
    const songs = p.songs.map((t) => t.song);
    if (songs[0]) playSong(songs[0], songs);
  };

  if (loading) {
    return (
      <div className="space-y-8">
        <div className="h-10 w-64 animate-pulse rounded bg-white/5" />
        <LoadingGrid />
      </div>
    );
  }

  if (!stats || stats.counts.songs === 0) {
    return (
      <div className="mbx-fade-in">
        <EmptyState
          icon={<Music2 className="h-8 w-8" />}
          title="Your musicbox is empty"
          description={
            authStatus === "authenticated"
              ? "Upload an audio file or import a YouTube link to start building your library. ID3 tags and cover art are extracted automatically."
              : "Log in to upload your first track and start building your library."
          }
        />
        {authStatus === "authenticated" && (
          <div className="flex flex-wrap justify-center gap-3">
            <Button onClick={() => setUploadOpen(true)} size="lg">
              <Upload className="mr-2 h-4 w-4" /> Upload a file
            </Button>
            <Button onClick={() => setYtOpen(true)} size="lg" variant="outline">
              <Youtube className="mr-2 h-4 w-4" /> Import from YouTube
            </Button>
          </div>
        )}
        <UploadDialog open={uploadOpen} onOpenChange={setUploadOpen} />
        <YouTubeImportDialog open={ytOpen} onOpenChange={setYtOpen} />
      </div>
    );
  }

  return (
    <div className="mbx-fade-in space-y-10">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          {greeting()}
        </h1>
        <div className="mt-3 flex flex-wrap gap-3 text-sm">
          <StatPill label="songs" value={stats.counts.songs} />
          <StatPill label="albums" value={stats.counts.albums} />
          <StatPill label="artists" value={stats.counts.artists} />
          <StatPill label="vocalists" value={stats.counts.vocalists} />
          <StatPill label="playlists" value={stats.counts.playlists} />
        </div>
      </div>

      {stats.topSongs.length > 0 && (
        <section>
          <SectionHeader title="Top played" />
          <CardGrid>
            {stats.topSongs.slice(0, 6).map((song: SongDTO) => (
              <QuickPickTile key={song.id} song={song} />
            ))}
          </CardGrid>
        </section>
      )}

      {stats.topVocalists && stats.topVocalists.length > 0 && (
        <section>
          <SectionHeader
            title="Top vocalists"
            action="See all"
            onAction={() => go({ name: "library", tab: "vocalists" })}
          />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {stats.topVocalists.slice(0, 6).map((v: VocalistDTO) => (
              <button
                key={v.id}
                onClick={() => go({ name: "vocalist", id: v.id })}
                className="group flex flex-col items-center gap-3 rounded-lg bg-white/[0.03] p-4 text-center transition-colors hover:bg-white/[0.08]"
              >
                <div className="flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-primary/30 to-purple-950/50 transition-transform group-hover:scale-105">
                  <Mic2 className="h-7 w-7 text-white/50" />
                </div>
                <div className="clamp-1 text-sm font-semibold">{v.name}</div>
                <div className="text-xs text-muted-foreground">
                  {v.songCount ?? 0} songs
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {stats.recentAlbums.length > 0 && (
        <section>
          <SectionHeader
            title="Recently added albums"
            action="See all"
            onAction={() => go({ name: "library", tab: "albums" })}
          />
          <CardGrid>
            {stats.recentAlbums.map((album: AlbumDTO) => (
              <AlbumCard
                key={album.id}
                album={album}
                onOpen={(a) => go({ name: "album", id: a.id })}
                onPlay={playAlbum}
              />
            ))}
          </CardGrid>
        </section>
      )}

      {stats.recentPlaylists.length > 0 && (
        <section>
          <SectionHeader
            title="Your playlists"
            action="See all"
            onAction={() => go({ name: "library", tab: "playlists" })}
          />
          <CardGrid>
            {stats.recentPlaylists.map((playlist: PlaylistDTO) => (
              <PlaylistCard
                key={playlist.id}
                playlist={playlist}
                onOpen={(p) => go({ name: "playlist", id: p.id })}
                onPlay={playPlaylist}
              />
            ))}
          </CardGrid>
        </section>
      )}

      {stats.recentSongs.length > 0 && (
        <section>
          <SectionHeader title="Recently added songs" />
          <div className="rounded-lg bg-white/[0.02] p-2">
            {stats.recentSongs.map((song: SongDTO, i: number) => (
              <SongRow
                key={song.id}
                song={song}
                index={i + 1}
                queue={stats.recentSongs}
                onAddToPlaylist={(s) => useAddToPlaylist.getState().open(s)}
                canDelete={false}
              />
            ))}
          </div>
        </section>
      )}

      <UploadDialog open={uploadOpen} onOpenChange={setUploadOpen} />
      <YouTubeImportDialog open={ytOpen} onOpenChange={setYtOpen} />
    </div>
  );
}

function StatPill({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center gap-1.5 rounded-full bg-white/5 px-3 py-1.5 text-xs">
      <Sparkles className="h-3 w-3 text-primary" />
      <span className="font-semibold tabular-nums">{value}</span>
      <span className="text-muted-foreground">{label}</span>
    </div>
  );
}

function QuickPickTile({ song }: { song: SongDTO }) {
  const playSong = usePlayerStore((s) => s.playSong);
  const currentSong = usePlayerStore((s) => s.currentSong);
  const isCurrent = currentSong?.id === song.id;
  return (
    <button
      onClick={() => playSong(song, [song])}
      className={`group flex items-center gap-3 rounded-md bg-white/[0.04] p-2 pr-3 text-left transition-colors hover:bg-white/[0.1] ${
        isCurrent ? "ring-1 ring-primary/50" : ""
      }`}
    >
      <div className="relative h-12 w-12 shrink-0">
        <ArtworkThumb song={song} />
      </div>
      <span className="clamp-1 flex-1 text-sm font-medium">{song.title}</span>
    </button>
  );
}

// small inline artwork to avoid an extra import cycle
function ArtworkThumb({ song }: { song: SongDTO }) {
  return (
    <ArtworkImage
      src={songArtwork(song)}
      alt={song.title}
      seed={song.id}
      className="h-12 w-12"
    />
  );
}
