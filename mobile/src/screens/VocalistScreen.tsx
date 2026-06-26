// Hope's Musicbox (mobile) — Vocalist detail screen.
import React, { useEffect, useState, useLayoutEffect } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
} from "react-native";
import { Play, ChevronLeft, Mic2 } from "lucide-react-native";
import { api } from "../api/client";
import { theme } from "../theme";
import { MediaCard } from "../components/MediaCard";
import { SongRow } from "../components/SongRow";
import { usePlayerStore } from "../store/playerStore";
import { useNavigation, useRoute } from "@react-navigation/native";
import type { VocalistDTO, AlbumDTO, SongDTO } from "../types";

type VocalistDetail = VocalistDTO & {
  songs: SongDTO[];
  albums: (AlbumDTO & { artistName: string | null })[];
};

export function VocalistScreen() {
  const navigation = useNavigation();
  const route = useRoute<any>();
  const id = route.params?.id as string;
  const [vocalist, setVocalist] = useState<VocalistDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const playQueue = usePlayerStore((s) => s.playQueue);

  useEffect(() => {
    api
      .vocalist(id)
      .then(setVocalist as (v: VocalistDetail) => void)
      .finally(() => setLoading(false));
  }, [id]);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: vocalist?.name ?? "Vocalist",
      headerLeft: () => (
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={{ paddingRight: 12 }}
        >
          <ChevronLeft size={24} color={theme.colors.foreground} />
        </TouchableOpacity>
      ),
    });
  }, [navigation, vocalist]);

  if (loading)
    return (
      <View style={styles.center}>
        <ActivityIndicator color={theme.colors.primary} />
      </View>
    );
  if (!vocalist)
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>Not found</Text>
      </View>
    );

  return (
    <FlatList
      style={styles.scroll}
      contentContainerStyle={{ paddingBottom: 100 }}
      data={[1]}
      keyExtractor={() => "root"}
      ListHeaderComponent={
        <View style={styles.header}>
          <View
            style={[styles.avatar, { backgroundColor: theme.colors.primary }]}
          >
            <Mic2 size={64} color={theme.colors.white} />
          </View>
          <Text style={styles.label}>VOCALIST</Text>
          <Text style={styles.title}>{vocalist.name}</Text>
          <Text style={styles.subtitle}>
            {vocalist.songs.length} song{vocalist.songs.length !== 1 ? "s" : ""}
            {vocalist.albums.length > 0
              ? ` · ${vocalist.albums.length} album${vocalist.albums.length !== 1 ? "s" : ""}`
              : ""}
          </Text>
          {vocalist.songs.length > 0 && (
            <TouchableOpacity
              onPress={() => playQueue(vocalist.songs, 0)}
              style={styles.playBtn}
            >
              <Play
                size={20}
                color={theme.colors.black}
                fill={theme.colors.black}
              />
              <Text style={styles.playText}>Play</Text>
            </TouchableOpacity>
          )}
        </View>
      }
      renderItem={() => (
        <View>
          {vocalist.albums.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Appears on</Text>
              <FlatList
                horizontal
                showsHorizontalScrollIndicator={false}
                data={vocalist.albums}
                keyExtractor={(a) => a.id}
                renderItem={({ item: a }) => (
                  <MediaCard
                    album={a}
                    onOpen={() =>
                      navigation.navigate("Album", { id: a.id, title: a.title })
                    }
                  />
                )}
              />
            </View>
          )}
          {vocalist.songs.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Songs</Text>
              <View style={styles.songList}>
                {vocalist.songs.map((song, i) => (
                  <SongRow
                    key={song.id}
                    song={song}
                    index={i}
                    queue={vocalist.songs}
                  />
                ))}
              </View>
            </View>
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
  avatar: {
    width: 160,
    height: 160,
    borderRadius: 80,
    alignItems: "center",
    justifyContent: "center",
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
  section: { marginBottom: theme.spacing.xl },
  sectionTitle: {
    color: theme.colors.foreground,
    fontSize: theme.fontSizes.lg,
    fontWeight: theme.fontWeights.bold,
    marginBottom: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
  },
  songList: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.md,
    marginHorizontal: theme.spacing.md,
    overflow: "hidden",
  },
});
