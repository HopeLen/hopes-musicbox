"use client";

// Hope's Musicbox — Playlist detail view.
// Hero header + song list + add-songs picker (search songs to add) + delete.

import { useEffect, useState } from "react";
import { api } from "@/lib/api/client";
import { useUIStore } from "@/store/uiStore";
import { usePlayerStore } from "@/store/playerStore";
import { useAuthStore } from "@/store/authStore";
import { useAddToPlaylist } from "@/store/addToPlaylistStore";
import type { PlaylistWithSongsDTO, SongDTO } from "@/lib/types";
import { playlistArtwork } from "@/lib/api/artwork";
import { ArtworkImage } from "@/components/musicbox/ArtworkImage";
import { SongRow } from "@/components/musicbox/SongRow";
import { EmptyState } from "./shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Play,
  Pause,
  Clock,
  ListMusic,
  ChevronLeft,
  Plus,
  Trash2,
  X,
  Loader2,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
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

export function PlaylistView({ id }: { id: string }) {
  const back = useUIStore((s) => s.back);
  const go = useUIStore((s) => s.go);
  const playQueue = usePlayerStore((s) => s.playQueue);
  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const currentSong = usePlayerStore((s) => s.currentSong);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const queue = usePlayerStore((s) => s.queue);
  const authStatus = useAuthStore((s) => s.status);

  const [playlist, setPlaylist] = useState<PlaylistWithSongsDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { toast } = useToast();

  const load = () => {
    setLoading(true);
    api
      .playlist(id)
      .then(setPlaylist)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [id]);

  if (loading) {
    return (
      <div className="mbx-fade-in space-y-6">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end">
          <div className="h-48 w-48 animate-pulse rounded-md bg-white/5" />
          <div className="flex-1 space-y-3">
            <div className="h-4 w-20 animate-pulse rounded bg-white/5" />
            <div className="h-10 w-64 animate-pulse rounded bg-white/5" />
          </div>
        </div>
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="h-14 animate-pulse rounded-md bg-white/[0.03]"
            />
          ))}
        </div>
      </div>
    );
  }

  if (!playlist) {
    return (
      <EmptyState
        icon={<ListMusic className="h-8 w-8" />}
        title="Playlist not found"
      />
    );
  }

  const songs = playlist.songs.map((t) => t.song);
  const isPlaylistPlaying =
    songs.length > 0 &&
    songs.some((s) => s.id === currentSong?.id) &&
    queue.length === songs.length &&
    isPlaying;

  const handlePlay = () => {
    if (
      songs.some((s) => s.id === currentSong?.id) &&
      queue.length === songs.length
    ) {
      togglePlay();
    } else if (songs[0]) {
      playQueue(songs, 0);
    }
  };

  const handleRemove = async (songId: string) => {
    try {
      const updated = await api.removeSongFromPlaylist(playlist.id, songId);
      setPlaylist(updated);
      toast({ title: "Removed from playlist" });
    } catch (e) {
      toast({
        title: "Failed",
        description: (e as Error).message,
        variant: "destructive",
      });
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await api.deletePlaylist(playlist.id);
      toast({ title: "Playlist deleted" });
      go({ name: "library", tab: "playlists" });
    } catch (e) {
      toast({
        title: "Failed",
        description: (e as Error).message,
        variant: "destructive",
      });
    } finally {
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  const canManage = authStatus === "authenticated";

  return (
    <div className="mbx-fade-in space-y-6">
      <button
        onClick={back}
        className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="h-4 w-4" /> Back
      </button>

      {/* Hero */}
      <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-end">
        <ArtworkImage
          src={playlistArtwork(playlist)}
          alt={playlist.name}
          seed={playlist.id}
          className="h-48 w-48 shadow-2xl sm:h-56 sm:w-56"
          rounded="rounded-md"
          iconClassName="h-1/3 w-1/3"
        />
        <div className="flex-1 text-center sm:text-left">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Playlist
          </div>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-5xl">
            {playlist.name}
          </h1>
          {playlist.description && (
            <p className="mt-2 clamp-2 text-sm text-muted-foreground">
              {playlist.description}
            </p>
          )}
          <div className="mt-3 text-sm text-muted-foreground">
            {songs.length} song{songs.length !== 1 ? "s" : ""}
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-3">
        <Button
          onClick={handlePlay}
          disabled={songs.length === 0}
          size="lg"
          className="h-12 w-12 rounded-full p-0"
          aria-label={isPlaylistPlaying ? "Pause" : "Play playlist"}
        >
          {isPlaylistPlaying ? (
            <Pause className="h-5 w-5 fill-current" />
          ) : (
            <Play className="h-5 w-5 translate-x-[1px] fill-current" />
          )}
        </Button>
        {canManage && (
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setAddOpen(true)}
            >
              <Plus className="mr-2 h-4 w-4" /> Add songs
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setConfirmDelete(true)}
              className="text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="mr-2 h-4 w-4" /> Delete
            </Button>
          </>
        )}
      </div>

      {/* Song list */}
      {songs.length === 0 ? (
        <EmptyState
          icon={<ListMusic className="h-8 w-8" />}
          title="This playlist is empty"
          description={
            canManage ? "Add songs with the “Add songs” button." : undefined
          }
        />
      ) : (
        <div className="rounded-lg bg-white/[0.02] p-2">
          <div className="mb-1 grid grid-cols-[auto_1fr_auto] items-center gap-3 border-b border-white/5 px-2 pb-2 text-xs uppercase tracking-wider text-muted-foreground">
            <span className="w-10 text-center">#</span>
            <span>Title</span>
            <Clock className="h-3.5 w-3.5" />
          </div>
          {songs.map((song, i) => (
            <div key={song.id} className="group relative">
              <SongRow
                song={song}
                index={i + 1}
                queue={songs}
                onAddToPlaylist={(s) => useAddToPlaylist.getState().open(s)}
                canEdit={canManage}
                canDelete={false}
              />
              {canManage && (
                <button
                  onClick={() => handleRemove(song.id)}
                  className="absolute right-14 top-1/2 hidden -translate-y-1/2 rounded-full p-1.5 text-muted-foreground hover:bg-white/10 hover:text-destructive group-hover:block"
                  aria-label="Remove from playlist"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      <AddSongsDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        playlistId={playlist.id}
        existingIds={new Set(songs.map((s) => s.id))}
        onAdded={() => load()}
      />

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{playlist.name}”?</AlertDialogTitle>
            <AlertDialogDescription>
              The playlist will be removed. The songs themselves stay in your
              library.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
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

function AddSongsDialog({
  open,
  onOpenChange,
  playlistId,
  existingIds,
  onAdded,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  playlistId: string;
  existingIds: Set<string>;
  onAdded: () => void;
}) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<SongDTO[]>([]);
  const [loading, setLoading] = useState(false);
  const [adding, setAdding] = useState<string | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    api
      .songs({ pageSize: 100 })
      .then((r) => setResults(r.items))
      .finally(() => setLoading(false));
  }, [open]);

  const filtered = q.trim()
    ? results.filter(
        (s) =>
          s.title.toLowerCase().includes(q.toLowerCase()) ||
          s.artist?.name?.toLowerCase().includes(q.toLowerCase()),
      )
    : results;

  const handleAdd = async (songId: string) => {
    setAdding(songId);
    try {
      await api.addSongToPlaylist(playlistId, songId);
      toast({ title: "Added to playlist" });
      onAdded();
    } catch (e) {
      toast({
        title: "Failed",
        description: (e as Error).message,
        variant: "destructive",
      });
    } finally {
      setAdding(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add songs</DialogTitle>
          <DialogDescription>
            Search and pick songs to add to this playlist.
          </DialogDescription>
        </DialogHeader>
        <Input
          placeholder="Filter songs…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          autoFocus
        />
        <ScrollArea className="musicbox-scroll max-h-80">
          <div className="flex flex-col gap-1 pr-2">
            {loading ? (
              <div className="py-8 text-center text-sm text-muted-foreground">
                Loading…
              </div>
            ) : filtered.length === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground">
                No songs found.
              </div>
            ) : (
              filtered.map((song) => {
                const exists = existingIds.has(song.id);
                return (
                  <div
                    key={song.id}
                    className="flex items-center gap-3 rounded-md p-2 hover:bg-white/5"
                  >
                    <ArtworkImage
                      src={
                        song.album?.imageUrl
                          ? `/api/artwork/${encodeURIComponent(song.album.imageUrl)}`
                          : null
                      }
                      alt={song.title}
                      seed={song.id}
                      className="h-10 w-10 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="clamp-1 text-sm font-medium">
                        {song.title}
                      </div>
                      <div className="clamp-1 text-xs text-muted-foreground">
                        {song.artist?.name ?? "Unknown Artist"}
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant={exists ? "secondary" : "default"}
                      disabled={exists || adding === song.id}
                      onClick={() => handleAdd(song.id)}
                    >
                      {adding === song.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : exists ? (
                        "Added"
                      ) : (
                        <>
                          <Plus className="mr-1 h-3.5 w-3.5" /> Add
                        </>
                      )}
                    </Button>
                  </div>
                );
              })
            )}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
