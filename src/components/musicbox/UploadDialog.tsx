"use client";

// Hope's Musicbox — Upload dialog.
// Accepts an audio file + optional metadata overrides. The backend auto-extracts
// ID3 tags via music-metadata, so most uploads need no manual input.

import { useState, useRef, useEffect } from "react";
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
import { Upload, Music2, Loader2, X } from "lucide-react";
import { TagInput } from "./TagInput";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onDone?: () => void;
}

export function UploadDialog({ open, onOpenChange, onDone }: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [artist, setArtist] = useState("");
  const [album, setAlbum] = useState("");
  const [albumArtist, setAlbumArtist] = useState("");
  const [releaseYear, setReleaseYear] = useState("");
  const [trackNumber, setTrackNumber] = useState("");
  const [vocalists, setVocalists] = useState<string[]>([]);
  const [vocalistSuggestions, setVocalistSuggestions] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const { toast } = useToast();

  // Load existing vocalist names once for autocomplete suggestions.
  useEffect(() => {
    if (open) {
      api
        .vocalists()
        .then(({ items }) => setVocalistSuggestions(items.map((v) => v.name)))
        .catch(() => {});
    }
  }, [open]);

  const reset = () => {
    setFile(null);
    setTitle("");
    setArtist("");
    setAlbum("");
    setAlbumArtist("");
    setReleaseYear("");
    setTrackNumber("");
    setVocalists([]);
  };

  const handleFiles = (files: FileList | null) => {
    const f = files?.[0];
    if (!f) return;
    setFile(f);
    // Pre-fill title from filename as a hint (backend will prefer ID3).
    if (!title)
      setTitle(f.name.replace(/\.[^/.]+$/, "").replace(/[_-]+/g, " "));
  };

  const handleSubmit = async () => {
    if (!file) {
      toast({ title: "Choose an audio file first", variant: "destructive" });
      return;
    }
    setUploading(true);
    try {
      const meta: Record<string, string> = {};
      if (title.trim()) meta.title = title.trim();
      if (artist.trim()) meta.artist = artist.trim();
      if (album.trim()) meta.album = album.trim();
      if (albumArtist.trim()) meta.albumArtist = albumArtist.trim();
      if (releaseYear.trim()) meta.releaseYear = releaseYear.trim();
      if (trackNumber.trim()) meta.trackNumber = trackNumber.trim();

      const result = await api.upload(file, meta, vocalists);
      toast({
        title: "Upload complete",
        description: `"${result.song.title}" added${
          result.album ? ` to album "${result.album.title}"` : ""
        }`,
      });
      reset();
      onOpenChange(false);
      onDone?.();
    } catch (e) {
      toast({
        title: "Upload failed",
        description: (e as Error).message,
        variant: "destructive",
      });
    } finally {
      setUploading(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!uploading) onOpenChange(v);
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto musicbox-scroll sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Upload music</DialogTitle>
          <DialogDescription>
            Drop an audio file — ID3 tags (title, artist, album, cover art) are
            auto-extracted. You can override any field below.
          </DialogDescription>
        </DialogHeader>

        {/* Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            handleFiles(e.dataTransfer.files);
          }}
          onClick={() => inputRef.current?.click()}
          className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-8 text-center transition-colors ${
            dragOver
              ? "border-primary bg-primary/5"
              : "border-border hover:border-primary/50"
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept="audio/*,.mp3,.flac,.ogg,.wav,.m4a,.aac"
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
          />
          {file ? (
            <div className="flex items-center gap-2 text-sm">
              <Music2 className="h-5 w-5 text-primary" />
              <span className="font-medium">{file.name}</span>
              <span className="text-muted-foreground">
                ({(file.size / 1024 / 1024).toFixed(1)} MB)
              </span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setFile(null);
                }}
                className="ml-2 rounded-full p-1 hover:bg-white/10"
                aria-label="Remove file"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ) : (
            <>
              <Upload className="h-8 w-8 text-muted-foreground" />
              <div className="text-sm font-medium">
                Drop audio file here or click to browse
              </div>
              <div className="text-xs text-muted-foreground">
                MP3, FLAC, OGG, WAV, M4A, AAC
              </div>
            </>
          )}
        </div>

        {/* Optional metadata overrides */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="u-title">Title</Label>
            <Input
              id="u-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Auto from tags"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="u-artist">Artist</Label>
            <Input
              id="u-artist"
              value={artist}
              onChange={(e) => setArtist(e.target.value)}
              placeholder="Auto from tags"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="u-album">Album</Label>
            <Input
              id="u-album"
              value={album}
              onChange={(e) => setAlbum(e.target.value)}
              placeholder="Auto from tags"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="u-albumartist">Album artist</Label>
            <Input
              id="u-albumartist"
              value={albumArtist}
              onChange={(e) => setAlbumArtist(e.target.value)}
              placeholder="Auto from tags"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="u-year">Release year</Label>
            <Input
              id="u-year"
              value={releaseYear}
              onChange={(e) => setReleaseYear(e.target.value)}
              placeholder="e.g. 2024"
              inputMode="numeric"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="u-track">Track number</Label>
            <Input
              id="u-track"
              value={trackNumber}
              onChange={(e) => setTrackNumber(e.target.value)}
              placeholder="e.g. 1"
              inputMode="numeric"
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="u-vocalists">Vocalists</Label>
            <TagInput
              id="u-vocalists"
              values={vocalists}
              onChange={setVocalists}
              placeholder="Add a vocalist (Enter or comma to add)"
              suggestions={vocalistSuggestions}
            />
            <p className="text-xs text-muted-foreground">
              Guest vocalist(s) on this track — used to browse &amp; filter your
              library. Not auto-extracted.
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="ghost"
            onClick={() => onOpenChange(false)}
            disabled={uploading}
          >
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={uploading || !file}>
            {uploading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Uploading…
              </>
            ) : (
              <>
                <Upload className="mr-2 h-4 w-4" /> Upload
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
