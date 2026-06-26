"use client";

// Hope's Musicbox — Library view with tabs (albums / artists / vocalists / playlists / songs).

import { useEffect, useState } from "react";
import { api } from "@/lib/api/client";
import { useUIStore } from "@/store/uiStore";
import { useAddToPlaylist } from "@/store/addToPlaylistStore";
import { useAuthStore } from "@/store/authStore";
import type {
  SongDTO,
  AlbumDTO,
  ArtistDTO,
  PlaylistDTO,
  VocalistDTO,
} from "@/lib/types";
import { AlbumCard } from "@/components/musicbox/AlbumCard";
import { PlaylistCard } from "@/components/musicbox/PlaylistCard";
import { SongRow } from "@/components/musicbox/SongRow";
import { CardGrid, EmptyState, LoadingGrid } from "./shared";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import {
  Trash2,
  Music2,
  Disc3,
  User2,
  Mic2,
  ListMusic,
  Plus,
  Loader2,
} from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";

type Tab = "albums" | "artists" | "vocalists" | "playlists" | "songs";

export function LibraryView({ initialTab }: { initialTab: Tab }) {
  const go = useUIStore((s) => s.go);
  const [tab, setTab] = useState<Tab>(initialTab);
  const [albums, setAlbums] = useState<AlbumDTO[]>([]);
  const [artists, setArtists] = useState<ArtistDTO[]>([]);
  const [vocalists, setVocalists] = useState<VocalistDTO[]>([]);
  const [playlists, setPlaylists] = useState<PlaylistDTO[]>([]);
  const [songs, setSongs] = useState<SongDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const authStatus = useAuthStore((s) => s.status);
  const [delTarget, setDelTarget] = useState<{
    kind: "song" | "album" | "playlist";
    id: string;
    name: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const { toast } = useToast();

  const loadAll = async () => {
    setLoading(true);
    try {
      const [a, ar, v, p, s] = await Promise.all([
        api.albums(),
        api.artists(),
        api.vocalists(),
        api.playlists(),
        api.songs({ pageSize: 200 }),
      ]);
      setAlbums(a.items);
      setArtists(ar.items);
      setVocalists(v.items);
      setPlaylists(p.items);
      setSongs(s.items);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const playAlbum = async (album: AlbumDTO) => {
    const a = await api.album(album.id);
    const list = a.songs.map((t) => t.song);
    if (list[0]) usePlayerStore.getState().playQueue(list, 0);
  };

  const confirmDelete = async () => {
    if (!delTarget) return;
    setDeleting(true);
    try {
      if (delTarget.kind === "song") await api.deleteSong(delTarget.id);
      if (delTarget.kind === "album") await api.deleteAlbum(delTarget.id);
      if (delTarget.kind === "playlist") await api.deletePlaylist(delTarget.id);
      toast({ title: `${delTarget.kind} deleted` });
      await loadAll();
    } catch (e) {
      toast({
        title: "Delete failed",
        description: (e as Error).message,
        variant: "destructive",
      });
    } finally {
      setDeleting(false);
      setDelTarget(null);
    }
  };

  return (
    <div className="mbx-fade-in space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Your Library
        </h1>
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
        <TabsList>
          <TabsTrigger value="albums" className="gap-1.5">
            <Disc3 className="h-3.5 w-3.5" /> Albums
          </TabsTrigger>
          <TabsTrigger value="artists" className="gap-1.5">
            <User2 className="h-3.5 w-3.5" /> Artists
          </TabsTrigger>
          <TabsTrigger value="vocalists" className="gap-1.5">
            <Mic2 className="h-3.5 w-3.5" /> Vocalists
          </TabsTrigger>
          <TabsTrigger value="playlists" className="gap-1.5">
            <ListMusic className="h-3.5 w-3.5" /> Playlists
          </TabsTrigger>
          <TabsTrigger value="songs" className="gap-1.5">
            <Music2 className="h-3.5 w-3.5" /> Songs
          </TabsTrigger>
        </TabsList>

        <TabsContent value="albums" className="mt-6">
          {loading ? (
            <LoadingGrid />
          ) : albums.length === 0 ? (
            <EmptyState
              icon={<Disc3 className="h-8 w-8" />}
              title="No albums yet"
              description="Upload music to populate your library."
            />
          ) : (
            <CardGrid>
              {albums.map((album) => (
                <AlbumCard
                  key={album.id}
                  album={album}
                  onOpen={(a) => go({ name: "album", id: a.id })}
                  onPlay={playAlbum}
                />
              ))}
            </CardGrid>
          )}
        </TabsContent>

        <TabsContent value="artists" className="mt-6">
          {loading ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="flex flex-col items-center gap-3 rounded-lg bg-white/[0.03] p-4"
                >
                  <div className="h-24 w-24 animate-pulse rounded-full bg-white/5" />
                  <div className="h-3 w-16 animate-pulse rounded bg-white/5" />
                </div>
              ))}
            </div>
          ) : artists.length === 0 ? (
            <EmptyState
              icon={<User2 className="h-8 w-8" />}
              title="No artists yet"
            />
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {artists.map((a) => (
                <button
                  key={a.id}
                  onClick={() => go({ name: "artist", id: a.id })}
                  className="group flex flex-col items-center gap-3 rounded-lg bg-white/[0.03] p-4 text-center transition-colors hover:bg-white/[0.08]"
                >
                  <div className="flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-primary/30 to-purple-950/50 transition-transform group-hover:scale-105">
                    <User2 className="h-8 w-8 text-white/50" />
                  </div>
                  <div className="clamp-1 text-sm font-semibold">{a.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {a.albumCount ?? 0} albums · {a.songCount ?? 0} songs
                  </div>
                </button>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="vocalists" className="mt-6">
          {loading ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="flex flex-col items-center gap-3 rounded-lg bg-white/[0.03] p-4"
                >
                  <div className="h-24 w-24 animate-pulse rounded-full bg-white/5" />
                  <div className="h-3 w-16 animate-pulse rounded bg-white/5" />
                </div>
              ))}
            </div>
          ) : vocalists.length === 0 ? (
            <EmptyState
              icon={<Mic2 className="h-8 w-8" />}
              title="No vocalists yet"
              description="Add vocalist names when uploading or editing a song to browse by vocalist here."
            />
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {vocalists.map((v) => (
                <button
                  key={v.id}
                  onClick={() => go({ name: "vocalist", id: v.id })}
                  className="group flex flex-col items-center gap-3 rounded-lg bg-white/[0.03] p-4 text-center transition-colors hover:bg-white/[0.08]"
                >
                  <div className="flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-primary/30 to-purple-950/50 transition-transform group-hover:scale-105">
                    <Mic2 className="h-8 w-8 text-white/50" />
                  </div>
                  <div className="clamp-1 text-sm font-semibold">{v.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {v.songCount ?? 0} song{(v.songCount ?? 0) !== 1 ? "s" : ""}
                  </div>
                </button>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="playlists" className="mt-6">
          {loading ? (
            <LoadingGrid />
          ) : playlists.length === 0 ? (
            <EmptyState
              icon={<ListMusic className="h-8 w-8" />}
              title="No playlists yet"
              description="Create a playlist from the sidebar."
            />
          ) : (
            <CardGrid>
              {playlists.map((playlist) => (
                <PlaylistCard
                  key={playlist.id}
                  playlist={playlist}
                  onOpen={(p) => go({ name: "playlist", id: p.id })}
                />
              ))}
            </CardGrid>
          )}
        </TabsContent>

        <TabsContent value="songs" className="mt-6">
          {loading ? (
            <div className="space-y-2">
              {Array.from({ length: 8 }).map((_, i) => (
                <div
                  key={i}
                  className="h-14 animate-pulse rounded-md bg-white/[0.03]"
                />
              ))}
            </div>
          ) : songs.length === 0 ? (
            <EmptyState
              icon={<Music2 className="h-8 w-8" />}
              title="No songs yet"
            />
          ) : (
            <div className="rounded-lg bg-white/[0.02] p-2">
              {songs.map((song, i) => (
                <SongRow
                  key={song.id}
                  song={song}
                  index={i + 1}
                  queue={songs}
                  onAddToPlaylist={(s) => useAddToPlaylist.getState().open(s)}
                  canEdit={authStatus === "authenticated"}
                  canDelete={authStatus === "authenticated"}
                  onDelete={(s) =>
                    setDelTarget({ kind: "song", id: s.id, name: s.title })
                  }
                />
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      <AlertDialog
        open={!!delTarget}
        onOpenChange={(v) => !v && setDelTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{delTarget?.name}”?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone.{" "}
              {delTarget?.kind === "song"
                ? "The audio file will be removed from disk."
                : "The record and its contents will be removed."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="mr-2 h-4 w-4" />
              )}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// lazy import to avoid circular dep at module load
import { usePlayerStore } from "@/store/playerStore";
