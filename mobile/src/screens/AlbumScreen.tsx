// Hope's Musicbox (mobile) — Album detail screen.
import React, { useEffect, useState, useLayoutEffect } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
} from "react-native";
import { Play, Pause, ChevronLeft } from "lucide-react-native";
import { api } from "../api/client";
import { theme } from "../theme";
import { ArtworkImage } from "../components/ArtworkImage";
import { SongRow } from "../components/SongRow";
import { usePlayerStore } from "../store/playerStore";
import { useNavigation, useRoute } from "@react-navigation/native";
import type { AlbumWithSongsDTO } from "../types";

export function AlbumScreen() {
  const navigation = useNavigation();
  const route = useRoute<any>();
  const id = route.params?.id as string;
  const [album, setAlbum] = useState<AlbumWithSongsDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const playQueue = usePlayerStore((s) => s.playQueue);
  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const currentSong = usePlayerStore((s) => s.currentSong);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const queue = usePlayerStore((s) => s.queue);

  useEffect(() => {
    api
      .album(id)
      .then(setAlbum)
      .finally(() => setLoading(false));
  }, [id]);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: album?.title ?? "Album",
      headerLeft: () => (
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={{ paddingRight: 12 }}
        >
          <ChevronLeft size={24} color={theme.colors.foreground} />
        </TouchableOpacity>
      ),
    });
  }, [navigation, album]);

  if (loading)
    return (
      <View style={styles.center}>
        <ActivityIndicator color={theme.colors.primary} />
      </View>
    );
  if (!album)
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>Not found</Text>
      </View>
    );

  const songs = album.songs.map((t) => t.song);
  const isPlayingThis =
    songs.some((s) => s.id === currentSong?.id) &&
    queue.length === songs.length &&
    isPlaying;

  const handlePlay = () => {
    if (
      songs.some((s) => s.id === currentSong?.id) &&
      queue.length === songs.length
    )
      togglePlay();
    else if (songs[0]) playQueue(songs, 0);
  };

  return (
    <FlatList
      style={styles.scroll}
      contentContainerStyle={{ paddingBottom: 100 }}
      data={[1]}
      keyExtractor={() => "header"}
      ListHeaderComponent={
        <View style={styles.header}>
          <ArtworkImage
            url={album.imageUrl}
            seed={album.id}
            size={200}
            radius={12}
            style={{ alignSelf: "center" }}
          />
          <Text style={styles.label}>ALBUM</Text>
          <Text style={styles.title}>{album.title}</Text>
          <Text style={styles.subtitle}>
            {album.artist?.name ?? "Unknown Artist"}
            {album.releaseYear ? ` · ${album.releaseYear}` : ""}
            {" · "}
            {songs.length} song{songs.length !== 1 ? "s" : ""}
          </Text>
          <TouchableOpacity
            onPress={handlePlay}
            style={styles.playBtn}
            disabled={songs.length === 0}
          >
            {isPlayingThis ? (
              <Pause
                size={20}
                color={theme.colors.black}
                fill={theme.colors.black}
              />
            ) : (
              <Play
                size={20}
                color={theme.colors.black}
                fill={theme.colors.black}
              />
            )}
            <Text style={styles.playText}>
              {isPlayingThis ? "Pause" : "Play"}
            </Text>
          </TouchableOpacity>
        </View>
      }
      renderItem={() => (
        <View style={styles.songList}>
          {songs.map((song, i) => (
            <SongRow key={song.id} song={song} index={i} queue={songs} />
          ))}
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: theme.colors.background },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.background,
  },
  muted: { color: theme.colors.muted },
  header: {
    alignItems: "center",
    padding: theme.spacing.md,
    paddingBottom: theme.spacing.lg,
  },
  label: {
    color: theme.colors.primary,
    fontSize: theme.fontSizes.xs,
    fontWeight: theme.fontWeights.bold,
    marginTop: theme.spacing.md,
    letterSpacing: 1.5,
  },
  title: {
    color: theme.colors.foreground,
    fontSize: theme.fontSizes.title,
    fontWeight: theme.fontWeights.bold,
    textAlign: "center",
    marginTop: 4,
  },
  subtitle: {
    color: theme.colors.muted,
    fontSize: theme.fontSizes.sm,
    marginTop: 6,
    textAlign: "center",
  },
  playBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: theme.radii.pill,
    marginTop: theme.spacing.md,
  },
  playText: {
    color: theme.colors.black,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold,
  },
  songList: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.md,
    marginHorizontal: theme.spacing.md,
    overflow: "hidden",
  },
});
