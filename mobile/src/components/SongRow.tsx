// Hope's Musicbox (mobile) — A single song row.
import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { Play, Pause, MoreVertical, Plus } from "lucide-react-native";
import { theme } from "../theme";
import { usePlayerStore, formatTime } from "../store/playerStore";
import { ArtworkImage } from "./ArtworkImage";
import type { SongDTO } from "../types";

interface Props {
  song: SongDTO;
  queue?: SongDTO[];
  index?: number;
  showArtwork?: boolean;
  onMore?: (song: SongDTO) => void;
}

export function SongRow({
  song,
  queue,
  index,
  showArtwork = true,
  onMore,
}: Props) {
  const currentSong = usePlayerStore((s) => s.currentSong);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const playSong = usePlayerStore((s) => s.playSong);
  const togglePlay = usePlayerStore((s) => s.togglePlay);

  const isCurrent = currentSong?.id === song.id;
  const playingNow = isCurrent && isPlaying;

  const handlePress = () => {
    if (isCurrent) togglePlay();
    else playSong(song, queue);
  };

  return (
    <TouchableOpacity
      onPress={handlePress}
      activeOpacity={0.7}
      style={[styles.row, isCurrent && styles.rowActive]}
    >
      <View style={styles.left}>
        {showArtwork ? (
          <View>
            <ArtworkImage
              songAlbumArt={song.album?.imageUrl}
              seed={song.id}
              size={48}
            />
            <View style={styles.playOverlay}>
              {playingNow ? (
                <Pause
                  size={18}
                  color={theme.colors.white}
                  fill={theme.colors.white}
                />
              ) : (
                <Play
                  size={18}
                  color={theme.colors.white}
                  fill={theme.colors.white}
                />
              )}
            </View>
          </View>
        ) : (
          <View style={styles.indexWrap}>
            {isCurrent ? (
              <View style={styles.eqRow}>
                <View style={[styles.eqBar, styles.eqBar1]} />
                <View style={[styles.eqBar, styles.eqBar2]} />
                <View style={[styles.eqBar, styles.eqBar3]} />
              </View>
            ) : (
              <Text style={styles.indexText}>{(index ?? 0) + 1}</Text>
            )}
          </View>
        )}
      </View>

      <View style={styles.body}>
        <Text
          numberOfLines={1}
          style={[styles.title, isCurrent && styles.titleActive]}
        >
          {song.title}
        </Text>
        <Text numberOfLines={1} style={styles.subtitle}>
          {song.artist?.name ?? "Unknown Artist"}
          {song.album ? ` · ${song.album.title}` : ""}
          {song.vocalists && song.vocalists.length > 0
            ? ` · vox: ${song.vocalists.map((v) => v.name).join(", ")}`
            : ""}
        </Text>
      </View>

      <View style={styles.right}>
        {onMore && (
          <TouchableOpacity
            onPress={() => onMore(song)}
            style={styles.iconBtn}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <MoreVertical size={18} color={theme.colors.muted} />
          </TouchableOpacity>
        )}
        <Text style={styles.duration}>{formatTime(song.duration)}</Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 8,
    borderRadius: 8,
  },
  rowActive: {
    backgroundColor: theme.colors.primaryFaint,
  },
  left: {
    marginRight: theme.spacing.md,
  },
  indexWrap: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  indexText: {
    color: theme.colors.muted,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.medium,
  },
  playOverlay: {
    position: "absolute",
    inset: 0,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.45)",
    borderRadius: 8,
  },
  body: {
    flex: 1,
  },
  title: {
    color: theme.colors.foreground,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.semibold,
  },
  titleActive: {
    color: theme.colors.primary,
  },
  subtitle: {
    color: theme.colors.muted,
    fontSize: theme.fontSizes.sm,
    marginTop: 2,
  },
  right: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  iconBtn: {
    padding: 6,
  },
  duration: {
    color: theme.colors.muted,
    fontSize: theme.fontSizes.xs,
    fontVariant: ["tabular-nums"],
    width: 38,
    textAlign: "right",
  },
  eqRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 2,
    height: 16,
  },
  eqBar: {
    width: 3,
    backgroundColor: theme.colors.primary,
    borderRadius: 2,
  },
  eqBar1: { height: "60%" },
  eqBar2: { height: "100%" },
  eqBar3: { height: "40%" },
});
