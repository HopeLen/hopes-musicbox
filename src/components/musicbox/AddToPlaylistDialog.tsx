"use client";

// Hope's Musicbox — "Add to playlist" dialog.
// Opened from any SongRow via the addToPlaylistStore. Lets the user pick a
// destination playlist or create a new one inline.

import { useEffect, useState } from "react";
import { api } from "@/lib/api/client";
import { useAddToPlaylist } from "@/store/addToPlaylistStore";
import { useToast } from "@/hooks/use-toast";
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
import { playlistArtwork } from "@/lib/api/artwork";
import { ArtworkImage } from "./ArtworkImage";
import type { PlaylistDTO } from "@/lib/types";
import { ListMusic, Plus, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export function AddToPlaylistDialog() {
  const song = useAddToPlaylist((s) => s.song);
  const close = useAddToPlaylist((s) => s.close);
  const [playlists, setPlaylists] = useState<PlaylistDTO[]>([]);
  const [loading, setLoading] = useState(false);
  const [adding, setAdding] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const { toast } = useToast();

  useEffect(() => {
    if (!song) return;
    setLoading(true);
    api
      .playlists()
      .then(({ items }) => setPlaylists(items))
      .finally(() => setLoading(false));
  }, [song]);

  const handleAdd = async (playlistId: string) => {
    if (!song) return;
    setAdding(playlistId);
    try {
      await api.addSongToPlaylist(playlistId, song.id);
      toast({ title: "Added to playlist" });
      close();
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

  const handleCreate = async () => {
    if (!song || !newName.trim()) return;
    setCreating(true);
    try {
      const p = await api.createPlaylist({ name: newName.trim() });
      await api.addSongToPlaylist(p.id, song.id);
      toast({ title: "Playlist created & song added" });
      setNewName("");
      close();
    } catch (e) {
      toast({
        title: "Failed",
        description: (e as Error).message,
        variant: "destructive",
      });
    } finally {
      setCreating(false);
    }
  };

  return (
    <Dialog open={!!song} onOpenChange={(v) => !v && close()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add to playlist</DialogTitle>
          <DialogDescription className="clamp-1">
            Choose a playlist for{" "}
            <span className="font-medium text-foreground">“{song?.title}”</span>
          </DialogDescription>
        </DialogHeader>

        <div className="flex gap-2">
          <Input
            placeholder="New playlist name"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleCreate()}
          />
          <Button
            onClick={handleCreate}
            disabled={creating || !newName.trim()}
            size="icon"
          >
            {creating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
          </Button>
        </div>

        <ScrollArea className="musicbox-scroll max-h-72">
          <div className="flex flex-col gap-1 pr-2">
            {loading ? (
              <div className="py-8 text-center text-sm text-muted-foreground">
                Loading playlists…
              </div>
            ) : playlists.length === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground">
                No playlists yet — create one above.
              </div>
            ) : (
              playlists.map((p) => (
                <button
                  key={p.id}
                  onClick={() => handleAdd(p.id)}
                  disabled={adding === p.id}
                  className={cn(
                    "flex items-center gap-3 rounded-md p-2 text-left transition-colors hover:bg-white/5",
                    adding === p.id && "opacity-60",
                  )}
                >
                  <ArtworkImage
                    src={playlistArtwork(p)}
                    alt={p.name}
                    seed={p.id}
                    className="h-10 w-10 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="clamp-1 text-sm font-medium">{p.name}</div>
                    <div className="clamp-1 text-xs text-muted-foreground">
                      {p.songCount ?? 0} songs
                    </div>
                  </div>
                  {adding === p.id ? (
                    <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                  ) : (
                    <ListMusic className="h-4 w-4 text-muted-foreground" />
                  )}
                </button>
              ))
            )}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
