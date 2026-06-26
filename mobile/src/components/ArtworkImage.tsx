// Hope's Musicbox (mobile) — Artwork image with gradient fallback.
import React, { useState } from "react";
import { View, Text, StyleSheet, ViewStyle } from "react-native";
import { Image } from "expo-image";
import { theme } from "../theme";
import { artworkUrl } from "../api/client";

interface Props {
  songAlbumArt?: string | null;
  url?: string | null;
  seed: string;
  size: number;
  radius?: number;
  style?: ViewStyle;
}

const GRADIENTS = [
  ["#6d28d9", "#3b0764"],
  ["#7c3aed", "#4c1d95"],
  ["#a21caf", "#4a044e"],
  ["#5b21b6", "#1e1b4b"],
  ["#9333ea", "#581c87"],
  ["#c026d3", "#701a75"],
];

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

export function ArtworkImage({
  songAlbumArt,
  url,
  seed,
  size,
  radius = 8,
  style,
}: Props) {
  const [errored, setErrored] = useState(false);
  const src = url ?? artworkUrl(songAlbumArt);
  const [c1, c2] = GRADIENTS[hash(seed) % GRADIENTS.length];

  if (!src || errored) {
    return (
      <View
        style={[
          {
            width: size,
            height: size,
            borderRadius: radius,
            backgroundColor: c1,
          },
          style,
        ]}
      >
        <View style={[styles.fallbackInner, { backgroundColor: c2 }]} />
        <Text style={styles.note}>♪</Text>
      </View>
    );
  }
  return (
    <Image
      source={{ uri: src }}
      style={[{ width: size, height: size, borderRadius: radius }, style]}
      contentFit="cover"
      transition={150}
      onError={() => setErrored(true)}
    />
  );
}

const styles = StyleSheet.create({
  fallbackInner: {
    position: "absolute",
    inset: 0,
    opacity: 0.5,
    borderRadius: 8,
  },
  note: {
    position: "absolute",
    alignSelf: "center",
    bottom: 0,
    top: 0,
    textAlign: "center",
    textAlignVertical: "center",
    color: "rgba(255,255,255,0.3)",
    fontSize: 24,
  },
});
