"use client";

// Hope's Musicbox — Left sidebar (Spotify-like).
// Logo + primary nav (Home / Search / Library) + playlists list + upload + auth.

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { useUIStore, type View } from "@/store/uiStore";
import { useAuthStore } from "@/store/authStore";
import { api } from "@/lib/api/client";
import type { PlaylistDTO } from "@/lib/types";
import { playlistArtwork } from "@/lib/api/artwork";
import { ArtworkImage } from "./ArtworkImage";
import { UploadDialog } from "./UploadDialog";
import { YouTubeImportDialog } from "./YouTubeImportDialog";
import { AddToPlaylistDialog } from "./AddToPlaylistDialog";
import { SongEditDialog } from "./SongEditDialog";
import { useSongEdit } from "@/store/songEditStore";
import { useToast } from "@/hooks/use-toast";
import {
  Home,
  Search,
  Library,
  Plus,
  Upload,
  Youtube,
  Music2,
  LogOut,
  ChevronLeft,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";

export function Sidebar() {
  const view = useUIStore((s) => s.view);
  const go = useUIStore((s) => s.go);
  const back = useUIStore((s) => s.back);
  const canGoBack = useUIStore((s) => s.history.length > 0);

  const authStatus = useAuthStore((s) => s.status);
  const logout = useAuthStore((s) => s.logout);

  const [playlists, setPlaylists] = useState<PlaylistDTO[]>([]);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [ytOpen, setYtOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const editingSong = useSongEdit((s) => s.song);
  const closeEdit = useSongEdit((s) => s.close);
  const { toast } = useToast();

  const loadPlaylists = async () => {
    try {
      const { items } = await api.playlists();
      setPlaylists(items);
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadPlaylists();
  }, [view, authStatus]);

  const navItem = (
    label: string,
    icon: React.ReactNode,
    target: View,
    active: boolean,
  ) => (
    <button
      onClick={() => go(target)}
      className={cn(
        "flex w-full items-center gap-4 rounded-md px-3 py-2 text-sm font-semibold transition-colors",
        active
          ? "text-foreground"
          : "text-muted-foreground hover:text-foreground",
      )}
    >
      {icon}
      {label}
    </button>
  );

  const handleCreate = async () => {
    if (!newName.trim()) return;
    try {
      await api.createPlaylist({
        name: newName.trim(),
        description: newDesc.trim() || undefined,
      });
      setNewName("");
      setNewDesc("");
      setCreateOpen(false);
      await loadPlaylists();
      toast({ title: "Playlist created" });
    } catch (e) {
      toast({
        title: "Failed to create playlist",
        description: (e as Error).message,
        variant: "destructive",
      });
    }
  };

  return (
    <aside className="flex h-full w-full flex-col gap-2 bg-sidebar p-2">
      {/* Top: brand + back */}
      <div className="flex items-center justify-between rounded-lg bg-black/30 px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <Music2 className="h-4 w-4" />
          </div>
          <span className="text-sm font-bold tracking-tight">
            Hope&apos;s Musicbox
          </span>
        </div>
        {canGoBack && (
          <button
            onClick={back}
            aria-label="Go back"
            className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-white/10 hover:text-foreground"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Primary nav */}
      <nav className="flex flex-col gap-1 rounded-lg bg-black/30 p-2">
        {navItem(
          "Home",
          <Home className="h-5 w-5" />,
          { name: "home" },
          view.name === "home",
        )}
        {navItem(
          "Search",
          <Search className="h-5 w-5" />,
          { name: "search", query: "" },
          view.name === "search",
        )}
        {navItem(
          "Library",
          <Library className="h-5 w-5" />,
          { name: "library", tab: "albums" },
          view.name === "library",
        )}
      </nav>

      {/* Library section header */}
      <div className="flex items-center justify-between rounded-lg bg-black/30 px-3 py-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Your Playlists
        </span>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setCreateOpen(true)}
            aria-label="Create playlist"
            className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-white/10 hover:text-foreground"
          >
            <Plus className="h-4 w-4" />
          </button>
          {authStatus === "authenticated" && (
            <>
              <button
                onClick={() => setUploadOpen(true)}
                aria-label="Upload music file"
                className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-white/10 hover:text-foreground"
              >
                <Upload className="h-4 w-4" />
              </button>
              <button
                onClick={() => setYtOpen(true)}
                aria-label="Import from YouTube"
                className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-white/10 hover:text-foreground"
              >
                <Youtube className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Playlists list */}
      <ScrollArea className="musicbox-scroll flex-1 rounded-lg bg-black/30">
        <div className="flex flex-col gap-0.5 p-2">
          {playlists.length === 0 ? (
            <div className="px-3 py-6 text-center text-xs text-muted-foreground">
              No playlists yet.
              <br />
              Create one with the + button.
            </div>
          ) : (
            playlists.map((p) => (
              <button
                key={p.id}
                onClick={() => go({ name: "playlist", id: p.id })}
                className={cn(
                  "flex items-center gap-3 rounded-md p-2 text-left transition-colors hover:bg-white/5",
                  view.name === "playlist" && view.id === p.id && "bg-white/10",
                )}
              >
                <ArtworkImage
                  src={playlistArtwork(p)}
                  alt={p.name}
                  seed={p.id}
                  className="h-10 w-10 shrink-0"
                />
                <div className="min-w-0">
                  <div className="clamp-1 text-sm font-medium text-foreground">
                    {p.name}
                  </div>
                  <div className="clamp-1 text-xs text-muted-foreground">
                    Playlist · {p.songCount ?? 0} songs
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      </ScrollArea>

      {/* Auth footer */}
      <div className="rounded-lg bg-black/30 p-2">
        {authStatus === "authenticated" ? (
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start text-muted-foreground hover:text-foreground"
            onClick={() => {
              logout();
              go({ name: "home" });
            }}
          >
            <LogOut className="mr-2 h-4 w-4" /> Log out
          </Button>
        ) : (
          <div className="px-2 py-1 text-xs text-muted-foreground">
            Guest mode · read-only
          </div>
        )}
      </div>

      <UploadDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        onDone={loadPlaylists}
      />
      <YouTubeImportDialog
        open={ytOpen}
        onOpenChange={setYtOpen}
        onDone={loadPlaylists}
      />
      <AddToPlaylistDialog />
      <SongEditDialog
        song={editingSong}
        onOpenChange={(v) => !v && closeEdit()}
      />

      {/* Create playlist dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create playlist</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-3 py-2">
            <Input
              placeholder="Playlist name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              autoFocus
            />
            <Input
              placeholder="Description (optional)"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={!newName.trim()}>
              Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </aside>
  );
}
