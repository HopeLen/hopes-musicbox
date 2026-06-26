// Hope's Musicbox (mobile) — Album / Playlist grid card.
import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { Play } from "lucide-react-native";
import { theme } from "../theme";
import { ArtworkImage } from "./ArtworkImage";
import type { AlbumDTO, PlaylistDTO } from "../types";

interface Props {
  // either an album or a playlist
  album?: AlbumDTO;
  playlist?: PlaylistDTO;
  onOpen: () => void;
  onPlay?: () => void;
}

export function MediaCard({ album, playlist, onOpen, onPlay }: Props) {
  const title = album?.title ?? playlist?.name ?? "";
  const subtitle =
    album?.artist?.name ??
    (album?.releaseYear ? String(album.releaseYear) : "") ??
    `${playlist?.songCount ?? 0} songs`;
  const art = album?.imageUrl ?? playlist?.imageUrl ?? null;
  const seed = album?.id ?? playlist?.id ?? title;

  return (
    <TouchableOpacity onPress={onOpen} activeOpacity={0.8} style={styles.card}>
      <View style={styles.artWrap}>
        <ArtworkImage url={art} seed={seed} size={150} radius={10} />
        {onPlay && (
          <TouchableOpacity
            onPress={(e) => {
              e.stopPropagation?.();
              onPlay();
            }}
            style={styles.playBtn}
            activeOpacity={0.85}
          >
            <Play
              size={20}
              color={theme.colors.black}
              fill={theme.colors.black}
            />
          </TouchableOpacity>
        )}
      </View>
      <Text numberOfLines={1} style={styles.title}>
        {title}
      </Text>
      <Text numberOfLines={1} style={styles.subtitle}>
        {subtitle}
      </Text>
    </TouchableOpacity>
  );
}

const cardWidth = theme.spacing.lg * 0 + 150; // matches art size

const styles = StyleSheet.create({
  card: {
    width: cardWidth,
    padding: theme.spacing.sm,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.surface,
  },
  artWrap: {
    position: "relative",
    marginBottom: theme.spacing.sm,
  },
  playBtn: {
    position: "absolute",
    right: 8,
    bottom: 8,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: theme.colors.black,
    shadowOpacity: 0.4,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 6,
  },
  title: {
    color: theme.colors.foreground,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.semibold,
  },
  subtitle: {
    color: theme.colors.muted,
    fontSize: theme.fontSizes.xs,
    marginTop: 2,
  },
});
