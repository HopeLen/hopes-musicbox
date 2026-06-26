// Hope's Musicbox (mobile) — Root navigation.
//
// Stack + bottom-tab layout:
//   - Bottom tabs: Home / Search / Library
//   - Stack: Album, Playlist, Artist, Vocalist, NowPlaying (pushed on top of tabs)
//   - Login: shown as a modal when the user taps a protected action while logged out

import React from "react";
import { NavigationContainer, DarkTheme } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import {
  Home,
  Search,
  Library,
  Mic2,
  Disc3,
  User2,
  ListMusic,
} from "lucide-react-native";
import { theme } from "../theme";
import { HomeScreen } from "../screens/HomeScreen";
import { SearchScreen } from "../screens/SearchScreen";
import { LibraryScreen } from "../screens/LibraryScreen";
import { AlbumScreen } from "../screens/AlbumScreen";
import { PlaylistScreen } from "../screens/PlaylistScreen";
import { ArtistScreen } from "../screens/ArtistScreen";
import { VocalistScreen } from "../screens/VocalistScreen";
import { NowPlayingScreen } from "../screens/NowPlayingScreen";
import { LoginScreen } from "../screens/LoginScreen";
import { MiniPlayer } from "../components/MiniPlayer";
import { usePlayerStore } from "../store/playerStore";

export type RootStackParamList = {
  Tabs: undefined;
  Album: { id: string; title?: string };
  Playlist: { id: string; name?: string };
  Artist: { id: string; name?: string };
  Vocalist: { id: string; name?: string };
  NowPlaying: undefined;
  Login: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tabs = createBottomTabNavigator();

function TabsScreen() {
  const currentSong = usePlayerStore((s) => s.currentSong);
  return (
    <>
      <Tabs.Navigator
        screenOptions={{
          headerShown: false,
          tabBarStyle: {
            backgroundColor: theme.colors.surface,
            borderTopColor: theme.colors.border,
            borderTopWidth: 1,
            height: 56,
            paddingBottom: 4,
          },
          tabBarActiveTintColor: theme.colors.primary,
          tabBarInactiveTintColor: theme.colors.muted,
          tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
        }}
      >
        <Tabs.Screen
          name="Home"
          component={HomeScreen}
          options={{
            tabBarIcon: ({ color }) => <Home size={22} color={color} />,
          }}
        />
        <Tabs.Screen
          name="Search"
          component={SearchScreen}
          options={{
            tabBarIcon: ({ color }) => <Search size={22} color={color} />,
          }}
        />
        <Tabs.Screen
          name="Library"
          component={LibraryScreen}
          options={{
            tabBarIcon: ({ color }) => <Library size={22} color={color} />,
          }}
        />
      </Tabs.Navigator>
      {currentSong && <MiniPlayer />}
    </>
  );
}

export function RootNavigator() {
  return (
    <NavigationContainer
      theme={{
        ...DarkTheme,
        colors: {
          ...DarkTheme.colors,
          background: theme.colors.background,
          card: theme.colors.surface,
          text: theme.colors.foreground,
          border: theme.colors.border,
          primary: theme.colors.primary,
        },
      }}
    >
      <Stack.Navigator
        screenOptions={{
          headerStyle: { backgroundColor: theme.colors.surface },
          headerTintColor: theme.colors.foreground,
          headerTitleStyle: { fontWeight: "700" },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: theme.colors.background },
        }}
      >
        <Stack.Screen
          name="Tabs"
          component={TabsScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="Album"
          component={AlbumScreen}
          options={{ title: "Album" }}
        />
        <Stack.Screen
          name="Playlist"
          component={PlaylistScreen}
          options={{ title: "Playlist" }}
        />
        <Stack.Screen
          name="Artist"
          component={ArtistScreen}
          options={{ title: "Artist" }}
        />
        <Stack.Screen
          name="Vocalist"
          component={VocalistScreen}
          options={{ title: "Vocalist" }}
        />
        <Stack.Screen
          name="NowPlaying"
          component={NowPlayingScreen}
          options={{ headerShown: false, presentation: "modal" }}
        />
        <Stack.Screen
          name="Login"
          component={LoginScreen}
          options={{ headerShown: false, presentation: "modal" }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

// Re-export icons used in the tab bar for clarity.
export { Mic2, Disc3, User2, ListMusic };
