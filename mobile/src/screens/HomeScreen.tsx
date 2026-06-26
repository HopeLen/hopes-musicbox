// Hope's Musicbox (mobile) — Home screen.
import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  RefreshControl,
  Dimensions,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { api } from "../api/client";
import { theme } from "../theme";
import { MediaCard } from "../components/MediaCard";
import { SongRow } from "../components/SongRow";
import { usePlayerStore } from "../store/playerStore";
import { ArtworkImage } from "../components/ArtworkImage";
import type { SongDTO, AlbumDTO, PlaylistDTO, VocalistDTO } from "../types";
import type { RootStackParamList } from "../navigation/RootNavigator";

const SCREEN_WIDTH = Dimensions.get("window").width;
const CARD_WIDTH = 150 + theme.spacing.sm * 2;

type Stats = Awaited<ReturnType<typeof api.stats>>;

export function HomeScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const playSong = usePlayerStore((s) => s.playSong);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const s = await api.stats();
      setStats(s);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const onRefresh = () => {
    setRefreshing(true);
    load();
  };

  const playAlbum = async (album: AlbumDTO) => {
    const a = await api.album(album.id);
    const songs = a.songs.map((t) => t.song);
    if (songs[0]) playSong(songs[0], songs);
  };

  const playPlaylist = async (p: PlaylistDTO) => {
    const pl = await api.playlist(p.id);
    const songs = pl.songs.map((t) => t.song);
    if (songs[0]) playSong(songs[0], songs);
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>Loading…</Text>
      </View>
    );
  }
  if (!stats) return null;

  return (
    <FlatList
      style={styles.scroll}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={theme.colors.primary}
        />
      }
      ListHeaderComponent={
        <>
          <Text style={styles.greeting}>{greeting()}</Text>
          <View style={styles.pillRow}>
            <Pill label="songs" value={stats.counts.songs} />
            <Pill label="albums" value={stats.counts.albums} />
            <Pill label="vocalists" value={stats.counts.vocalists} />
            <Pill label="playlists" value={stats.counts.playlists} />
          </View>
        </>
      }
      data={[
        {
          kind: "topSongs",
          title: "Top played",
          items: stats.topSongs.slice(0, 6),
        },
        {
          kind: "topVocalists",
          title: "Top vocalists",
          items: stats.topVocalists.slice(0, 6),
        },
        {
          kind: "recentAlbums",
          title: "Recently added",
          items: stats.recentAlbums,
        },
        {
          kind: "recentPlaylists",
          title: "Your playlists",
          items: stats.recentPlaylists,
        },
        {
          kind: "recentSongs",
          title: "Recent songs",
          items: stats.recentSongs,
        },
      ]}
      keyExtractor={(item) => item.kind}
      renderItem={({ item }) => {
        if (item.items.length === 0) return null;
        return (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{item.title}</Text>
            {item.kind === "recentSongs" ? (
              <View style={styles.songList}>
                {(item.items as SongDTO[]).map((song, i) => (
                  <SongRow
                    key={song.id}
                    song={song}
                    index={i}
                    queue={item.items as SongDTO[]}
                  />
                ))}
              </View>
            ) : item.kind === "topSongs" ? (
              <FlatList
                horizontal
                showsHorizontalScrollIndicator={false}
                data={item.items as SongDTO[]}
                keyExtractor={(s) => s.id}
                renderItem={({ item: song }) => (
                  <TouchableOpacity
                    style={styles.quickPick}
                    onPress={() => playSong(song, [song])}
                    activeOpacity={0.7}
                  >
                    <ArtworkImage
                      songAlbumArt={song.album?.imageUrl}
                      seed={song.id}
                      size={56}
                      radius={8}
                    />
                    <Text numberOfLines={1} style={styles.quickPickTitle}>
                      {song.title}
                    </Text>
                  </TouchableOpacity>
                )}
              />
            ) : item.kind === "topVocalists" ? (
              <FlatList
                horizontal
                showsHorizontalScrollIndicator={false}
                data={item.items as VocalistDTO[]}
                keyExtractor={(v) => v.id}
                renderItem={({ item: v }) => (
                  <TouchableOpacity
                    style={styles.vocalistCard}
                    onPress={() =>
                      navigation.navigate("Vocalist", {
                        id: v.id,
                        name: v.name,
                      })
                    }
                    activeOpacity={0.7}
                  >
                    <View style={styles.vocalistAvatar}>
                      <Text style={styles.vocalistInitial}>
                        {v.name.charAt(0).toUpperCase()}
                      </Text>
                    </View>
                    <Text numberOfLines={1} style={styles.vocalistName}>
                      {v.name}
                    </Text>
                    <Text style={styles.vocalistCount}>
                      {v.songCount ?? 0} songs
                    </Text>
                  </TouchableOpacity>
                )}
              />
            ) : (
              <FlatList
                horizontal
                showsHorizontalScrollIndicator={false}
                data={item.items as (AlbumDTO | PlaylistDTO)[]}
                keyExtractor={(m) => m.id}
                renderItem={({ item: m }) => (
                  <MediaCard
                    album={
                      "title" in m && "artistId" in m
                        ? (m as AlbumDTO)
                        : undefined
                    }
                    playlist={
                      "name" in m && "description" in m
                        ? (m as PlaylistDTO)
                        : undefined
                    }
                    onOpen={() => {
                      if ("artistId" in m)
                        navigation.navigate("Album", {
                          id: m.id,
                          title: m.title,
                        });
                      else
                        navigation.navigate("Playlist", {
                          id: m.id,
                          name: (m as PlaylistDTO).name,
                        });
                    }}
                    onPlay={() => {
                      if ("artistId" in m) playAlbum(m as AlbumDTO);
                      else playPlaylist(m as PlaylistDTO);
                    }}
                  />
                )}
              />
            )}
          </View>
        );
      }}
      ListEmptyComponent={<Text style={styles.muted}>No music yet.</Text>}
    />
  );
}

function greeting(): string {
  const h = new Date().getHours();
  if (h < 5) return "Good night";
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

function Pill({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.pill}>
      <Text style={styles.pillValue}>{value}</Text>
      <Text style={styles.pillLabel}> {label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: theme.colors.background },
  content: { padding: theme.spacing.md, paddingBottom: 100 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.background,
  },
  muted: { color: theme.colors.muted },
  greeting: {
    color: theme.colors.foreground,
    fontSize: theme.fontSizes.xxl,
    fontWeight: theme.fontWeights.bold,
    marginBottom: theme.spacing.md,
  },
  pillRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: theme.spacing.xl,
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.colors.surface,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: theme.radii.pill,
  },
  pillValue: {
    color: theme.colors.foreground,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.bold,
  },
  pillLabel: { color: theme.colors.muted, fontSize: theme.fontSizes.xs },
  section: { marginBottom: theme.spacing.xl },
  sectionTitle: {
    color: theme.colors.foreground,
    fontSize: theme.fontSizes.xl,
    fontWeight: theme.fontWeights.bold,
    marginBottom: theme.spacing.sm,
  },
  songList: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.md,
    overflow: "hidden",
  },
  quickPick: {
    width: 220,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: theme.colors.surface,
    padding: 8,
    borderRadius: theme.radii.md,
    marginRight: 8,
  },
  quickPickTitle: {
    flex: 1,
    color: theme.colors.foreground,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.semibold,
  },
  vocalistCard: { alignItems: "center", marginRight: 12, width: 100 },
  vocalistAvatar: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  vocalistInitial: {
    color: theme.colors.white,
    fontSize: 32,
    fontWeight: theme.fontWeights.bold,
  },
  vocalistName: {
    color: theme.colors.foreground,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.semibold,
  },
  vocalistCount: { color: theme.colors.muted, fontSize: theme.fontSizes.xs },
});
