// Hope's Musicbox (mobile) — Playlist detail screen.
import React, { useEffect, useState, useLayoutEffect } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Alert,
} from "react-native";
import { Play, Pause, ChevronLeft, Trash2, Plus } from "lucide-react-native";
import { api } from "../api/client";
import { theme } from "../theme";
import { ArtworkImage } from "../components/ArtworkImage";
import { SongRow } from "../components/SongRow";
import { usePlayerStore } from "../store/playerStore";
import { useAuthStore } from "../store/authStore";
import { useNavigation, useRoute } from "@react-navigation/native";
import type { PlaylistWithSongsDTO } from "../types";

export function PlaylistScreen() {
  const navigation = useNavigation();
  const route = useRoute<any>();
  const id = route.params?.id as string;
  const [playlist, setPlaylist] = useState<PlaylistWithSongsDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const playQueue = usePlayerStore((s) => s.playQueue);
  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const currentSong = usePlayerStore((s) => s.currentSong);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const queue = usePlayerStore((s) => s.queue);
  const authStatus = useAuthStore((s) => s.status);
  const canManage = authStatus === "authenticated";

  const load = () => {
    setLoading(true);
    api
      .playlist(id)
      .then(setPlaylist)
      .finally(() => setLoading(false));
  };
  useEffect(() => {
    load();
  }, [id]);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: playlist?.name ?? "Playlist",
      headerLeft: () => (
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={{ paddingRight: 12 }}
        >
          <ChevronLeft size={24} color={theme.colors.foreground} />
        </TouchableOpacity>
      ),
      headerRight: canManage
        ? () => (
            <TouchableOpacity
              onPress={() => {
                Alert.alert(
                  "Delete playlist?",
                  `"${playlist?.name}" will be removed. Songs stay in your library.`,
                  [
                    { text: "Cancel", style: "cancel" },
                    {
                      text: "Delete",
                      style: "destructive",
                      onPress: async () => {
                        await api.deletePlaylist(id);
                        navigation.goBack();
                      },
                    },
                  ],
                );
              }}
              style={{ paddingHorizontal: 8 }}
            >
              <Trash2 size={20} color={theme.colors.destructive} />
            </TouchableOpacity>
          )
        : undefined,
    });
  }, [navigation, playlist, canManage, id]);

  if (loading)
    return (
      <View style={styles.center}>
        <ActivityIndicator color={theme.colors.primary} />
      </View>
    );
  if (!playlist)
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>Not found</Text>
      </View>
    );

  const songs = playlist.songs.map((t) => t.song);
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

  const handleRemove = async (songId: string) => {
    const updated = await api.removeSongFromPlaylist(playlist.id, songId);
    setPlaylist(updated);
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
            url={playlist.imageUrl}
            seed={playlist.id}
            size={200}
            radius={12}
            style={{ alignSelf: "center" }}
          />
          <Text style={styles.label}>PLAYLIST</Text>
          <Text style={styles.title}>{playlist.name}</Text>
          {playlist.description ? (
            <Text style={styles.desc}>{playlist.description}</Text>
          ) : null}
          <Text style={styles.subtitle}>
            {songs.length} song{songs.length !== 1 ? "s" : ""}
          </Text>
          <View style={styles.actions}>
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
        </View>
      }
      renderItem={() => (
        <View style={styles.songList}>
          {songs.length === 0 ? (
            <Text style={styles.empty}>This playlist is empty.</Text>
          ) : (
            songs.map((song, i) => (
              <SongRow
                key={song.id}
                song={song}
                index={i}
                queue={songs}
                onMore={
                  canManage
                    ? (s) => {
                        Alert.alert(s.title, undefined, [
                          {
                            text: "Remove from playlist",
                            style: "destructive",
                            onPress: () => handleRemove(s.id),
                          },
                          { text: "Cancel", style: "cancel" },
                        ]);
                      }
                    : undefined
                }
              />
            ))
          )}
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
  desc: {
    color: theme.colors.muted,
    fontSize: theme.fontSizes.sm,
    marginTop: 6,
    textAlign: "center",
  },
  subtitle: {
    color: theme.colors.muted,
    fontSize: theme.fontSizes.sm,
    marginTop: 6,
  },
  actions: { flexDirection: "row", gap: 8, marginTop: theme.spacing.md },
  playBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: theme.radii.pill,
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
  empty: { color: theme.colors.muted, textAlign: "center", padding: 24 },
});
