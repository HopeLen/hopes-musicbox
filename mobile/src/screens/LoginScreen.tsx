// Hope's Musicbox (mobile) — Login screen (modal).
import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Music2, KeyRound, ChevronDown } from "lucide-react-native";
import { theme } from "../theme";
import { useAuthStore } from "../store/authStore";
import { useNavigation } from "@react-navigation/native";

export function LoginScreen() {
  const navigation = useNavigation();
  const login = useAuthStore((s) => s.login);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!password) return;
    setBusy(true);
    setError(null);
    try {
      await login(password);
      navigation.goBack();
    } catch {
      setError("Invalid password");
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <TouchableOpacity
        style={styles.closeBtn}
        onPress={() => navigation.goBack()}
      >
        <ChevronDown size={28} color={theme.colors.muted} />
      </TouchableOpacity>
      <View style={styles.logo}>
        <Music2 size={40} color={theme.colors.primary} />
      </View>
      <Text style={styles.title}>Admin Login</Text>
      <Text style={styles.subtitle}>
        Sign in to upload, import, and manage your music.
      </Text>

      <View style={styles.inputWrap}>
        <KeyRound size={18} color={theme.colors.muted} />
        <TextInput
          style={styles.input}
          value={password}
          onChangeText={setPassword}
          placeholder="Enter admin password"
          placeholderTextColor={theme.colors.muted}
          secureTextEntry
          autoCorrect={false}
          onSubmitEditing={handleSubmit}
          returnKeyType="go"
        />
      </View>

      {error && <Text style={styles.error}>{error}</Text>}

      <TouchableOpacity
        style={[styles.btn, (!password || busy) && styles.btnDisabled]}
        onPress={handleSubmit}
        disabled={!password || busy}
      >
        {busy ? (
          <ActivityIndicator color={theme.colors.black} />
        ) : (
          <Text style={styles.btnText}>Sign In</Text>
        )}
      </TouchableOpacity>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
  },
  closeBtn: { position: "absolute", top: 60, left: 16 },
  logo: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: theme.colors.primaryFaint,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  title: {
    color: theme.colors.foreground,
    fontSize: theme.fontSizes.xxl,
    fontWeight: theme.fontWeights.bold,
  },
  subtitle: {
    color: theme.colors.muted,
    fontSize: theme.fontSizes.sm,
    textAlign: "center",
    marginTop: 6,
    marginBottom: 32,
  },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    width: "100%",
    backgroundColor: theme.colors.surface,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 50,
    marginBottom: 12,
  },
  input: {
    flex: 1,
    color: theme.colors.foreground,
    fontSize: theme.fontSizes.md,
  },
  error: {
    color: theme.colors.destructive,
    fontSize: theme.fontSizes.sm,
    marginBottom: 8,
  },
  btn: {
    width: "100%",
    height: 50,
    borderRadius: 12,
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  btnDisabled: { opacity: 0.5 },
  btnText: {
    color: theme.colors.black,
    fontSize: theme.fontSizes.md,
    fontWeight: theme.fontWeights.bold,
  },
});
