// Hope's Musicbox (mobile) — App entry point.
//
// Boots TrackPlayer, loads the stored JWT, registers the playback service,
// and renders the root navigator. The whole app is a single navigation
// container; the hidden audio engine runs in the background.

import "react-native-gesture-handler";
import React, { useEffect, useState } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { ActivityIndicator, View, StyleSheet } from "react-native";
import { registerPlaybackService } from "./store/playbackService";
import { usePlayerStore } from "./store/playerStore";
import { useAuthStore } from "./store/authStore";
import { RootNavigator } from "./navigation/RootNavigator";
import { theme } from "./theme";

// Register the background playback service (must run before any UI).
registerPlaybackService();

export default function App() {
  const initPlayer = usePlayerStore((s) => s.init);
  const isReady = usePlayerStore((s) => s.isReady);
  const initAuth = useAuthStore((s) => s.init);
  const [authChecked, setAuthChecked] = useState(false);

  useEffect(() => {
    // Boot the audio engine + restore the saved JWT in parallel.
    initPlayer().catch(() => {});
    initAuth().finally(() => setAuthChecked(true));
  }, [initPlayer, initAuth]);

  if (!isReady || !authChecked) {
    return (
      <View style={styles.boot}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <RootNavigator />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  boot: {
    flex: 1,
    backgroundColor: theme.colors.background,
    alignItems: "center",
    justifyContent: "center",
  },
});
