// Hope's Musicbox (mobile) — Search screen.
import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  FlatList,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import { Search as SearchIcon } from "lucide-react-native";
import { api } from "../api/client";
import { theme } from "../theme";
import { SongRow } from "../components/SongRow";
import { MediaCard } from "../components/MediaCard";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { SongDTO, AlbumDTO, ArtistDTO, PlaylistDTO } from "../types";
import type { RootStackParamList } from "../navigation/RootNavigator";

export function SearchScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [q, setQ] = useState("");
  const [songs, setSongs] = useState<SongDTO[]>([]);
  const [albums, setAlbums] = useState<AlbumDTO[]>([]);
  const [artists, setArtists] = useState<ArtistDTO[]>([]);
  const [playlists, setPlaylists] = useState<PlaylistDTO[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const query = q.trim();
    if (!query) {
      setSongs([]);
      setAlbums([]);
      setArtists([]);
      setPlaylists([]);
      return;
    }
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const [s, a, ar, p] = await Promise.all([
          api.songs({ q: query, pageSize: 25 }),
          api.albums(query),
          api.artists(query),
          api.playlists(query),
        ]);
        setSongs(s.items);
        setAlbums(a.items);
        setArtists(ar.items);
        setPlaylists(p.items);
      } finally {
        setLoading(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  const has =
    songs.length + albums.length + artists.length + playlists.length > 0;

  return (
    <View style={styles.container}>
      <View style={styles.searchBar}>
        <SearchIcon size={18} color={theme.colors.muted} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Songs, albums, artists, vocalists"
          placeholderTextColor={theme.colors.muted}
          style={styles.input}
          autoCorrect={false}
        />
      </View>

      {loading && (
        <ActivityIndicator
          color={theme.colors.primary}
          style={{ marginTop: 20 }}
        />
      )}

      {!loading && !has && q.trim() !== "" && (
        <Text style={styles.empty}>No results for "{q}".</Text>
      )}
      {!loading && !has && q.trim() === "" && (
        <Text style={styles.empty}>What do you want to listen to?</Text>
      )}

      <FlatList
        data={[1]}
        keyExtractor={() => "root"}
        renderItem={() => (
          <View>
            {artists.length > 0 && (
              <Section title="Artists">
                <FlatList
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  data={artists}
                  keyExtractor={(a) => a.id}
                  renderItem={({ item: a }) => (
                    <MediaCard
                      playlist={{
                        id: a.id,
                        name: a.name,
                        description: null,
                        imageUrl: a.imageUrl,
                        songCount: a.songCount,
                        createdAt: "",
                      }}
                      onOpen={() =>
                        navigation.navigate("Artist", {
                          id: a.id,
                          name: a.name,
                        })
                      }
                    />
                  )}
                />
              </Section>
            )}
            {albums.length > 0 && (
              <Section title="Albums">
                <FlatList
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  data={albums}
                  keyExtractor={(a) => a.id}
                  renderItem={({ item: a }) => (
                    <MediaCard
                      album={a}
                      onOpen={() =>
                        navigation.navigate("Album", {
                          id: a.id,
                          title: a.title,
                        })
                      }
                    />
                  )}
                />
              </Section>
            )}
            {playlists.length > 0 && (
              <Section title="Playlists">
                <FlatList
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  data={playlists}
                  keyExtractor={(p) => p.id}
                  renderItem={({ item: p }) => (
                    <MediaCard
                      playlist={p}
                      onOpen={() =>
                        navigation.navigate("Playlist", {
                          id: p.id,
                          name: p.name,
                        })
                      }
                    />
                  )}
                />
              </Section>
            )}
            {songs.length > 0 && (
              <Section title="Songs">
                <View style={styles.songList}>
                  {songs.map((song, i) => (
                    <SongRow
                      key={song.id}
                      song={song}
                      index={i}
                      queue={songs}
                    />
                  ))}
                </View>
              </Section>
            )}
          </View>
        )}
      />
    </View>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    margin: theme.spacing.md,
    paddingHorizontal: 12,
    height: 44,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.pill,
  },
  input: {
    flex: 1,
    color: theme.colors.foreground,
    fontSize: theme.fontSizes.md,
  },
  empty: {
    textAlign: "center",
    color: theme.colors.muted,
    marginTop: 40,
    paddingHorizontal: 20,
  },
  section: { marginBottom: theme.spacing.xl, paddingLeft: theme.spacing.md },
  sectionTitle: {
    color: theme.colors.foreground,
    fontSize: theme.fontSizes.lg,
    fontWeight: theme.fontWeights.bold,
    marginBottom: theme.spacing.sm,
  },
  songList: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.md,
    overflow: "hidden",
  },
});
