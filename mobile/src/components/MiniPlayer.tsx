// Hope's Musicbox (mobile) — Mini player shown above the tab bar.
// Tapping it opens the full NowPlaying screen.

import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { Play, Pause, SkipForward } from "lucide-react-native";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { theme } from "../theme";
import { usePlayerStore } from "../store/playerStore";
import { ArtworkImage } from "./ArtworkImage";
import type { RootStackParamList } from "../navigation/RootNavigator";

export function MiniPlayer() {
  const currentSong = usePlayerStore((s) => s.currentSong);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const next = usePlayerStore((s) => s.next);
  const progress = usePlayerStore((s) => s.progress);
  const duration = usePlayerStore((s) => s.duration);
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  if (!currentSong) return null;

  const pct = duration > 0 ? Math.min(1, progress / duration) : 0;

  return (
    <View style={styles.wrap}>
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${pct * 100}%` }]} />
      </View>
      <View style={styles.row}>
        <TouchableOpacity
          style={styles.info}
          onPress={() => navigation.navigate("NowPlaying")}
          activeOpacity={0.8}
        >
          <ArtworkImage
            songAlbumArt={currentSong.album?.imageUrl}
            seed={currentSong.id}
            size={44}
            radius={6}
          />
          <View style={styles.text}>
            <Text numberOfLines={1} style={styles.title}>
              {currentSong.title}
            </Text>
            <Text numberOfLines={1} style={styles.subtitle}>
              {currentSong.artist?.name ?? "Unknown Artist"}
            </Text>
          </View>
        </TouchableOpacity>
        <View style={styles.controls}>
          <TouchableOpacity onPress={togglePlay} style={styles.btn} hitSlop={8}>
            {isPlaying ? (
              <Pause
                size={24}
                color={theme.colors.foreground}
                fill={theme.colors.foreground}
              />
            ) : (
              <Play
                size={24}
                color={theme.colors.foreground}
                fill={theme.colors.foreground}
              />
            )}
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => next()}
            style={styles.btn}
            hitSlop={8}
          >
            <SkipForward
              size={22}
              color={theme.colors.foreground}
              fill={theme.colors.foreground}
            />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: theme.colors.surfaceAlt,
    borderTopColor: theme.colors.border,
    borderTopWidth: 1,
  },
  progressTrack: {
    height: 2,
    backgroundColor: theme.colors.border,
  },
  progressFill: {
    height: 2,
    backgroundColor: theme.colors.primary,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 8,
    gap: theme.spacing.sm,
  },
  info: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
  },
  text: {
    flex: 1,
  },
  title: {
    color: theme.colors.foreground,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.semibold,
  },
  subtitle: {
    color: theme.colors.muted,
    fontSize: theme.fontSizes.xs,
    marginTop: 1,
  },
  controls: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  btn: {
    padding: 8,
  },
});
