// Hope's Musicbox (mobile) — Library screen with tabbed sections.
import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { Disc3, User2, Mic2, ListMusic, Music2 } from "lucide-react-native";
import { api } from "../api/client";
import { theme } from "../theme";
import { MediaCard } from "../components/MediaCard";
import { SongRow } from "../components/SongRow";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type {
  SongDTO,
  AlbumDTO,
  ArtistDTO,
  PlaylistDTO,
  VocalistDTO,
} from "../types";
import type { RootStackParamList } from "../navigation/RootNavigator";

type Tab = "albums" | "artists" | "vocalists" | "playlists" | "songs";

export function LibraryScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [tab, setTab] = useState<Tab>("albums");
  const [albums, setAlbums] = useState<AlbumDTO[]>([]);
  const [artists, setArtists] = useState<ArtistDTO[]>([]);
  const [vocalists, setVocalists] = useState<VocalistDTO[]>([]);
  const [playlists, setPlaylists] = useState<PlaylistDTO[]>([]);
  const [songs, setSongs] = useState<SongDTO[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.albums(),
      api.artists(),
      api.vocalists(),
      api.playlists(),
      api.songs({ pageSize: 200 }),
    ])
      .then(([a, ar, v, p, s]) => {
        setAlbums(a.items);
        setArtists(ar.items);
        setVocalists(v.items);
        setPlaylists(p.items);
        setSongs(s.items);
      })
      .finally(() => setLoading(false));
  }, []);

  const tabs: { key: Tab; label: string; icon: React.ReactNode }[] = [
    {
      key: "albums",
      label: "Albums",
      icon: <Disc3 size={14} color={theme.colors.foreground} />,
    },
    {
      key: "artists",
      label: "Artists",
      icon: <User2 size={14} color={theme.colors.foreground} />,
    },
    {
      key: "vocalists",
      label: "Vocalists",
      icon: <Mic2 size={14} color={theme.colors.foreground} />,
    },
    {
      key: "playlists",
      label: "Playlists",
      icon: <ListMusic size={14} color={theme.colors.foreground} />,
    },
    {
      key: "songs",
      label: "Songs",
      icon: <Music2 size={14} color={theme.colors.foreground} />,
    },
  ];

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Your Library</Text>
      <FlatList
        horizontal
        showsHorizontalScrollIndicator={false}
        data={tabs}
        keyExtractor={(t) => t.key}
        renderItem={({ item }) => (
          <TouchableOpacity
            onPress={() => setTab(item.key)}
            style={[styles.tab, tab === item.key && styles.tabActive]}
          >
            {item.icon}
            <Text
              style={[
                styles.tabLabel,
                tab === item.key && styles.tabLabelActive,
              ]}
            >
              {item.label}
            </Text>
          </TouchableOpacity>
        )}
        style={styles.tabsRow}
      />

      {loading ? (
        <ActivityIndicator
          color={theme.colors.primary}
          style={{ marginTop: 40 }}
        />
      ) : tab === "albums" ? (
        <FlatList
          data={albums}
          keyExtractor={(a) => a.id}
          numColumns={2}
          columnWrapperStyle={{ justifyContent: "flex-start", gap: 8 }}
          contentContainerStyle={{
            padding: theme.spacing.md,
            paddingBottom: 100,
          }}
          renderItem={({ item: a }) => (
            <MediaCard
              album={a}
              onOpen={() =>
                navigation.navigate("Album", { id: a.id, title: a.title })
              }
            />
          )}
        />
      ) : tab === "artists" ? (
        <FlatList
          data={artists}
          keyExtractor={(a) => a.id}
          numColumns={3}
          columnWrapperStyle={{ justifyContent: "flex-start", gap: 8 }}
          contentContainerStyle={{
            padding: theme.spacing.md,
            paddingBottom: 100,
          }}
          renderItem={({ item: a }) => (
            <TouchableOpacity
              onPress={() =>
                navigation.navigate("Artist", { id: a.id, name: a.name })
              }
              style={styles.avatarCard}
            >
              <View style={styles.avatar}>
                <Text style={styles.avatarInitial}>
                  {a.name.charAt(0).toUpperCase()}
                </Text>
              </View>
              <Text numberOfLines={1} style={styles.avatarName}>
                {a.name}
              </Text>
              <Text style={styles.avatarCount}>{a.songCount ?? 0} songs</Text>
            </TouchableOpacity>
          )}
        />
      ) : tab === "vocalists" ? (
        <FlatList
          data={vocalists}
          keyExtractor={(v) => v.id}
          numColumns={3}
          columnWrapperStyle={{ justifyContent: "flex-start", gap: 8 }}
          contentContainerStyle={{
            padding: theme.spacing.md,
            paddingBottom: 100,
          }}
          renderItem={({ item: v }) => (
            <TouchableOpacity
              onPress={() =>
                navigation.navigate("Vocalist", { id: v.id, name: v.name })
              }
              style={styles.avatarCard}
            >
              <View
                style={[
                  styles.avatar,
                  { backgroundColor: theme.colors.primary },
                ]}
              >
                <Text style={styles.avatarInitial}>
                  {v.name.charAt(0).toUpperCase()}
                </Text>
              </View>
              <Text numberOfLines={1} style={styles.avatarName}>
                {v.name}
              </Text>
              <Text style={styles.avatarCount}>{v.songCount ?? 0} songs</Text>
            </TouchableOpacity>
          )}
        />
      ) : tab === "playlists" ? (
        <FlatList
          data={playlists}
          keyExtractor={(p) => p.id}
          numColumns={2}
          columnWrapperStyle={{ justifyContent: "flex-start", gap: 8 }}
          contentContainerStyle={{
            padding: theme.spacing.md,
            paddingBottom: 100,
          }}
          renderItem={({ item: p }) => (
            <MediaCard
              playlist={p}
              onOpen={() =>
                navigation.navigate("Playlist", { id: p.id, name: p.name })
              }
            />
          )}
        />
      ) : (
        <FlatList
          data={songs}
          keyExtractor={(s) => s.id}
          contentContainerStyle={{ paddingBottom: 100 }}
          renderItem={({ item: song, index }) => (
            <SongRow song={song} index={index} queue={songs} />
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  title: {
    color: theme.colors.foreground,
    fontSize: theme.fontSizes.xxl,
    fontWeight: theme.fontWeights.bold,
    paddingHorizontal: theme.spacing.md,
    paddingTop: theme.spacing.md,
  },
  tabsRow: {
    paddingHorizontal: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  tab: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.surface,
    marginRight: 8,
  },
  tabActive: { backgroundColor: theme.colors.primary },
  tabLabel: {
    color: theme.colors.foreground,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.semibold,
  },
  tabLabelActive: { color: theme.colors.white },
  avatarCard: { alignItems: "center", marginBottom: 12, width: 110 },
  avatar: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: theme.colors.surfaceAlt,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  avatarInitial: {
    color: theme.colors.white,
    fontSize: 32,
    fontWeight: theme.fontWeights.bold,
  },
  avatarName: {
    color: theme.colors.foreground,
    fontSize: theme.fontSizes.sm,
    fontWeight: theme.fontWeights.semibold,
  },
  avatarCount: { color: theme.colors.muted, fontSize: theme.fontSizes.xs },
});
