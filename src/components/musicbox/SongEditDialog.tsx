"use client";

// Hope's Musicbox — Song edit dialog.
// Lets an authenticated admin fix tags after import: title, artist, album,
// release year, track number, and — crucially — the vocalist list (which is
// almost always wrong or missing from auto-extracted metadata).

import { useState, useEffect } from "react";
import { api } from "@/lib/api/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Loader2, Pencil } from "lucide-react";
import { TagInput } from "./TagInput";
import type { SongDTO } from "@/lib/types";

interface Props {
  song: SongDTO | null;
  onOpenChange: (v: boolean) => void;
  onSaved?: (song: SongDTO) => void;
}

export function SongEditDialog({ song, onOpenChange, onSaved }: Props) {
  const [title, setTitle] = useState("");
  const [artist, setArtist] = useState("");
  const [album, setAlbum] = useState("");
  const [albumArtist, setAlbumArtist] = useState("");
  const [releaseYear, setReleaseYear] = useState("");
  const [trackNumber, setTrackNumber] = useState("");
  const [vocalists, setVocalists] = useState<string[]>([]);
  const [vocalistSuggestions, setVocalistSuggestions] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  // Hydrate form whenever a new song is opened.
  useEffect(() => {
    if (!song) return;
    setTitle(song.title);
    setArtist(song.artist?.name ?? "");
    setAlbum(song.album?.title ?? "");
    setAlbumArtist("");
    setReleaseYear(
      song.album?.releaseYear ? String(song.album.releaseYear) : "",
    );
    setTrackNumber("");
    setVocalists(song.vocalists?.map((v) => v.name) ?? []);
  }, [song]);

  // Load vocalist name suggestions once.
  useEffect(() => {
    api
      .vocalists()
      .then(({ items }) => setVocalistSuggestions(items.map((v) => v.name)))
      .catch(() => {});
  }, [song]);

  if (!song) return null;

  const handleSave = async () => {
    setSaving(true);
    try {
      const data: Parameters<typeof api.updateSong>[1] = {};
      if (title.trim() && title !== song.title) data.title = title.trim();
      if (artist.trim() && artist !== (song.artist?.name ?? ""))
        data.artist = artist.trim();
      if (album.trim()) data.album = album.trim();
      if (albumArtist.trim()) data.albumArtist = albumArtist.trim();
      if (releaseYear.trim() && /^\d{4}$/.test(releaseYear.trim()))
        data.releaseYear = parseInt(releaseYear.trim(), 10);
      if (trackNumber.trim() && /^\d+$/.test(trackNumber.trim()))
        data.trackNumber = parseInt(trackNumber.trim(), 10);
      // Always send vocalists (replace semantics).
      data.vocalists = vocalists;

      const updated = await api.updateSong(song.id, data);
      toast({ title: "Song updated" });
      onSaved?.(updated);
      onOpenChange(false);
    } catch (e) {
      toast({
        title: "Update failed",
        description: (e as Error).message,
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={!!song} onOpenChange={(v) => !saving && onOpenChange(v)}>
      <DialogContent className="max-h-[90vh] overflow-y-auto musicbox-scroll sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Pencil className="h-4 w-4" /> Edit song
          </DialogTitle>
          <DialogDescription>
            Fix the tags on{" "}
            <span className="font-medium text-foreground">{song.title}</span>.
            Vocalist list is replaced with what you enter below.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="e-title">Title</Label>
            <Input
              id="e-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="e-artist">Artist / Circle</Label>
            <Input
              id="e-artist"
              value={artist}
              onChange={(e) => setArtist(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="e-album">Album</Label>
            <Input
              id="e-album"
              value={album}
              onChange={(e) => setAlbum(e.target.value)}
              placeholder="Leave empty to keep"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="e-albumartist">Album artist</Label>
            <Input
              id="e-albumartist"
              value={albumArtist}
              onChange={(e) => setAlbumArtist(e.target.value)}
              placeholder="Optional"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="e-year">Release year</Label>
            <Input
              id="e-year"
              value={releaseYear}
              onChange={(e) => setReleaseYear(e.target.value)}
              placeholder="e.g. 2024"
              inputMode="numeric"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="e-track">Track number</Label>
            <Input
              id="e-track"
              value={trackNumber}
              onChange={(e) => setTrackNumber(e.target.value)}
              placeholder="e.g. 1"
              inputMode="numeric"
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="e-vocalists">Vocalists</Label>
            <TagInput
              id="e-vocalists"
              values={vocalists}
              onChange={setVocalists}
              placeholder="Add a vocalist (Enter or comma to add)"
              suggestions={vocalistSuggestions}
            />
            <p className="text-xs text-muted-foreground">
              Replaces the current list. Used to browse &amp; filter your
              library.
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="ghost"
            onClick={() => onOpenChange(false)}
            disabled={saving}
          >
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Pencil className="mr-2 h-4 w-4" />
            )}
            Save changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
