"use client";

// Hope's Musicbox — YouTube import dialog.
// Paste a YouTube URL + optional metadata (including vocalists). The backend
// runs yt-dlp to fetch the audio, then parses it with music-metadata and adds
// it to your library exactly like a file upload.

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
import { Youtube, Loader2, Link2, AlertCircle } from "lucide-react";
import { TagInput } from "./TagInput";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onDone?: () => void;
}

export function YouTubeImportDialog({ open, onOpenChange, onDone }: Props) {
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [artist, setArtist] = useState("");
  const [album, setAlbum] = useState("");
  const [albumArtist, setAlbumArtist] = useState("");
  const [releaseYear, setReleaseYear] = useState("");
  const [trackNumber, setTrackNumber] = useState("");
  const [vocalists, setVocalists] = useState<string[]>([]);
  const [vocalistSuggestions, setVocalistSuggestions] = useState<string[]>([]);
  const [importing, setImporting] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (open) {
      api
        .vocalists()
        .then(({ items }) => setVocalistSuggestions(items.map((v) => v.name)))
        .catch(() => {});
    }
  }, [open]);

  const reset = () => {
    setUrl("");
    setTitle("");
    setArtist("");
    setAlbum("");
    setAlbumArtist("");
    setReleaseYear("");
    setTrackNumber("");
    setVocalists([]);
  };

  const looksLikeYoutube =
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/)/i.test(url);

  const handleSubmit = async () => {
    if (!url.trim()) {
      toast({ title: "Paste a video URL first", variant: "destructive" });
      return;
    }
    setImporting(true);
    try {
      const data: Parameters<typeof api.importYoutube>[0] = { url: url.trim() };
      if (title.trim()) data.title = title.trim();
      if (artist.trim()) data.artist = artist.trim();
      if (album.trim()) data.album = album.trim();
      if (albumArtist.trim()) data.albumArtist = albumArtist.trim();
      if (releaseYear.trim() && /^\d{4}$/.test(releaseYear.trim()))
        data.releaseYear = parseInt(releaseYear.trim(), 10);
      if (trackNumber.trim() && /^\d+$/.test(trackNumber.trim()))
        data.trackNumber = parseInt(trackNumber.trim(), 10);
      if (vocalists.length > 0) data.vocalists = vocalists;

      const result = await api.importYoutube(data);
      toast({
        title: "Import complete",
        description: `"${result.song.title}" added${result.album ? ` to album "${result.album.title}"` : ""}`,
      });
      reset();
      onOpenChange(false);
      onDone?.();
    } catch (e) {
      toast({
        title: "Import failed",
        description: (e as Error).message,
        variant: "destructive",
      });
    } finally {
      setImporting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!importing) onOpenChange(v);
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto musicbox-scroll sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Youtube className="h-5 w-5 text-primary" /> Import from YouTube
          </DialogTitle>
          <DialogDescription>
            Paste a YouTube link. The backend downloads the audio with yt-dlp,
            auto-extracts duration &amp; thumbnail, and adds the song to your
            library. Add the vocalist(s) manually since uploaders don&apos;t
            include that info.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-1.5">
          <Label htmlFor="yt-url">Video URL</Label>
          <div className="relative">
            <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="yt-url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=…"
              className="pl-9"
              autoFocus
            />
          </div>
          {url && !looksLikeYoutube && (
            <p className="flex items-center gap-1 text-xs text-amber-500">
              <AlertCircle className="h-3 w-3" /> That doesn&apos;t look like a
              YouTube URL — but yt-dlp supports many sites, so you can try it
              anyway.
            </p>
          )}
        </div>

        {/* Optional metadata overrides */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="yt-title">Title</Label>
            <Input
              id="yt-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Auto from video"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="yt-artist">Artist / Circle</Label>
            <Input
              id="yt-artist"
              value={artist}
              onChange={(e) => setArtist(e.target.value)}
              placeholder="Auto from channel"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="yt-album">Album</Label>
            <Input
              id="yt-album"
              value={album}
              onChange={(e) => setAlbum(e.target.value)}
              placeholder="Optional"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="yt-albumartist">Album artist</Label>
            <Input
              id="yt-albumartist"
              value={albumArtist}
              onChange={(e) => setAlbumArtist(e.target.value)}
              placeholder="Optional"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="yt-year">Release year</Label>
            <Input
              id="yt-year"
              value={releaseYear}
              onChange={(e) => setReleaseYear(e.target.value)}
              placeholder="e.g. 2024"
              inputMode="numeric"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="yt-track">Track number</Label>
            <Input
              id="yt-track"
              value={trackNumber}
              onChange={(e) => setTrackNumber(e.target.value)}
              placeholder="e.g. 1"
              inputMode="numeric"
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="yt-vocalists">Vocalists</Label>
            <TagInput
              id="yt-vocalists"
              values={vocalists}
              onChange={setVocalists}
              placeholder="Add a vocalist (Enter or comma to add)"
              suggestions={vocalistSuggestions}
            />
            <p className="text-xs text-muted-foreground">
              Guest vocalist(s) — added manually. Used to browse &amp; filter
              your library.
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="ghost"
            onClick={() => onOpenChange(false)}
            disabled={importing}
          >
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={importing || !url.trim()}>
            {importing ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Downloading…
              </>
            ) : (
              <>
                <Youtube className="mr-2 h-4 w-4" /> Import
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
