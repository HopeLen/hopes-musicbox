// Hope's Musicbox (mobile) — Full-screen Now Playing.
import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Repeat1,
  ChevronDown,
  Volume2,
  Volume1,
  VolumeX,
} from "lucide-react-native";
import Slider from "@react-native-community/slider";
import { theme } from "../theme";
import { usePlayerStore, formatTime } from "../store/playerStore";
import { ArtworkImage } from "../components/ArtworkImage";
import { useNavigation } from "@react-navigation/native";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

export function NowPlayingScreen() {
  const navigation = useNavigation();
  const currentSong = usePlayerStore((s) => s.currentSong);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const progress = usePlayerStore((s) => s.progress);
  const duration = usePlayerStore((s) => s.duration);
  const volume = usePlayerStore((s) => s.volume);
  const repeat = usePlayerStore((s) => s.repeat);
  const shuffle = usePlayerStore((s) => s.shuffle);

  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const next = usePlayerStore((s) => s.next);
  const prev = usePlayerStore((s) => s.prev);
  const seek = usePlayerStore((s) => s.seek);
  const setVolume = usePlayerStore((s) => s.setVolume);
  const cycleRepeat = usePlayerStore((s) => s.cycleRepeat);
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle);

  if (!currentSong) {
    return (
      <View style={styles.emptyWrap}>
        <TouchableOpacity
          style={styles.closeBtn}
          onPress={() => navigation.goBack()}
        >
          <ChevronDown size={28} color={theme.colors.muted} />
        </TouchableOpacity>
        <Text style={styles.emptyText}>Nothing playing</Text>
      </View>
    );
  }

  const VolIcon = volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      <TouchableOpacity
        style={styles.closeBtn}
        onPress={() => navigation.goBack()}
        hitSlop={12}
      >
        <ChevronDown size={28} color={theme.colors.muted} />
      </TouchableOpacity>

      <View style={styles.artWrap}>
        <ArtworkImage
          songAlbumArt={currentSong.album?.imageUrl}
          seed={currentSong.id}
          size={SCREEN_WIDTH - 64}
          radius={16}
        />
      </View>

      <View style={styles.info}>
        <Text numberOfLines={2} style={styles.title}>
          {currentSong.title}
        </Text>
        <Text numberOfLines={1} style={styles.artist}>
          {currentSong.artist?.name ?? "Unknown Artist"}
          {currentSong.vocalists && currentSong.vocalists.length > 0
            ? ` · vox: ${currentSong.vocalists.map((v) => v.name).join(", ")}`
            : ""}
        </Text>
      </View>

      <View style={styles.progressSection}>
        <Slider
          style={styles.slider}
          minimumValue={0}
          maximumValue={duration || 0}
          value={progress}
          onSlidingComplete={(v) => seek(v)}
          minimumTrackTintColor={theme.colors.primary}
          maximumTrackTintColor={theme.colors.borderStrong}
          thumbTintColor={theme.colors.white}
        />
        <View style={styles.timeRow}>
          <Text style={styles.time}>{formatTime(progress)}</Text>
          <Text style={styles.time}>{formatTime(duration)}</Text>
        </View>
      </View>

      <View style={styles.controls}>
        <TouchableOpacity onPress={toggleShuffle} style={styles.sideBtn}>
          <Shuffle
            size={22}
            color={shuffle ? theme.colors.primary : theme.colors.muted}
          />
          {shuffle && <View style={styles.dot} />}
        </TouchableOpacity>
        <TouchableOpacity onPress={prev} style={styles.transportBtn}>
          <SkipBack
            size={32}
            color={theme.colors.foreground}
            fill={theme.colors.foreground}
          />
        </TouchableOpacity>
        <TouchableOpacity onPress={togglePlay} style={styles.playBtn}>
          {isPlaying ? (
            <Pause
              size={32}
              color={theme.colors.black}
              fill={theme.colors.black}
            />
          ) : (
            <Play
              size={32}
              color={theme.colors.black}
              fill={theme.colors.black}
            />
          )}
        </TouchableOpacity>
        <TouchableOpacity onPress={() => next()} style={styles.transportBtn}>
          <SkipForward
            size={32}
            color={theme.colors.foreground}
            fill={theme.colors.foreground}
          />
        </TouchableOpacity>
        <TouchableOpacity onPress={cycleRepeat} style={styles.sideBtn}>
          {repeat === "one" ? (
            <Repeat1 size={22} color={theme.colors.primary} />
          ) : (
            <Repeat
              size={22}
              color={
                repeat !== "off" ? theme.colors.primary : theme.colors.muted
              }
            />
          )}
          {repeat !== "off" && <View style={styles.dot} />}
        </TouchableOpacity>
      </View>

      <View style={styles.volumeRow}>
        <VolIcon size={18} color={theme.colors.muted} />
        <Slider
          style={styles.volumeSlider}
          minimumValue={0}
          maximumValue={1}
          value={volume}
          onSlidingComplete={(v) => setVolume(v)}
          minimumTrackTintColor={theme.colors.muted}
          maximumTrackTintColor={theme.colors.border}
          thumbTintColor={theme.colors.white}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
    paddingHorizontal: 24,
    paddingTop: 60,
    paddingBottom: 40,
  },
  emptyWrap: {
    flex: 1,
    backgroundColor: theme.colors.background,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyText: { color: theme.colors.muted, fontSize: theme.fontSizes.lg },
  closeBtn: { position: "absolute", top: 50, left: 16, zIndex: 10 },
  artWrap: { alignItems: "center", marginBottom: 24, marginTop: 8 },
  info: { alignItems: "center", marginBottom: 24 },
  title: {
    color: theme.colors.foreground,
    fontSize: theme.fontSizes.xxl,
    fontWeight: theme.fontWeights.bold,
    textAlign: "center",
  },
  artist: {
    color: theme.colors.muted,
    fontSize: theme.fontSizes.md,
    marginTop: 6,
    textAlign: "center",
  },
  progressSection: { marginBottom: 16 },
  slider: { width: "100%", height: 40 },
  timeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: -4,
  },
  time: {
    color: theme.colors.muted,
    fontSize: theme.fontSizes.xs,
    fontVariant: ["tabular-nums"],
  },
  controls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 24,
  },
  sideBtn: { padding: 12, alignItems: "center" },
  transportBtn: { padding: 8 },
  playBtn: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: theme.colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
  dot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: theme.colors.primary,
    marginTop: 2,
  },
  volumeRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  volumeSlider: { flex: 1, height: 30 },
});
