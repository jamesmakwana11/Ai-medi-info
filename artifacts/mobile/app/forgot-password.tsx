import React, { useState } from "react";
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView,
  StyleSheet, Text, TextInput, TouchableOpacity, View,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";

export default function ForgotPasswordScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { forgotPassword } = useAuth();
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSend = async () => {
    setError(null);
    if (!email.trim()) {
      setError("Please enter your email.");
      return;
    }
    setLoading(true);
    try {
      const message = await forgotPassword(email.trim());
      setSent(message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 8, backgroundColor: colors.background, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>Forgot Password</Text>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          {sent ? (
            <View style={[styles.successBanner, { backgroundColor: "#10B98115", borderColor: "#10B98130" }]}>
              <Feather name="mail" size={22} color="#10B981" />
              <Text style={[styles.successText, { color: colors.foreground, fontFamily: "Inter_500Medium" }]}>{sent}</Text>
              <Text style={[styles.successSub, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
                Open the link from the {email.trim()} inbox to set a new password, then come back and log in.
              </Text>
            </View>
          ) : (
            <>
              <Text style={[styles.subtitle, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
                Enter the email you signed up with — we'll send a link to reset your password.
              </Text>

              {error && (
                <View style={[styles.errorBanner, { backgroundColor: "#EF444415", borderColor: "#EF444430" }]}>
                  <Feather name="alert-circle" size={16} color="#EF4444" />
                  <Text style={[styles.errorText, { color: "#EF4444", fontFamily: "Inter_400Regular" }]}>{error}</Text>
                </View>
              )}

              <Text style={[styles.label, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>Email</Text>
              <TextInput
                style={[styles.input, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border, fontFamily: "Inter_400Regular" }]}
                placeholder="you@example.com"
                placeholderTextColor={colors.mutedForeground}
                autoCapitalize="none"
                keyboardType="email-address"
                autoComplete="email"
                value={email}
                onChangeText={setEmail}
                onSubmitEditing={() => void handleSend()}
                returnKeyType="send"
              />

              <TouchableOpacity
                onPress={() => void handleSend()}
                disabled={loading}
                style={[styles.primaryBtn, { backgroundColor: colors.primary, opacity: loading ? 0.7 : 1 }]}
              >
                {loading ? <ActivityIndicator color="#fff" /> : (
                  <Text style={[styles.primaryBtnText, { fontFamily: "Inter_600SemiBold" }]}>Send Reset Link</Text>
                )}
              </TouchableOpacity>
            </>
          )}

          <View style={{ height: insets.bottom + 24 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 0.5, gap: 12 },
  backBtn: { padding: 6 },
  title: { flex: 1, fontSize: 20 },
  body: { padding: 16, gap: 10 },
  subtitle: { fontSize: 14, lineHeight: 20, marginBottom: 8 },
  errorBanner: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 12, borderWidth: 1, padding: 12, marginBottom: 4 },
  errorText: { fontSize: 13, flex: 1 },
  label: { fontSize: 13, marginTop: 6 },
  input: { borderWidth: 1, borderRadius: 14, padding: 14, fontSize: 15 },
  primaryBtn: { borderRadius: 14, paddingVertical: 15, alignItems: "center", marginTop: 14 },
  primaryBtnText: { color: "#fff", fontSize: 16 },
  successBanner: { alignItems: "center", gap: 10, borderRadius: 16, borderWidth: 1, padding: 24, marginTop: 12 },
  successText: { fontSize: 15, textAlign: "center" },
  successSub: { fontSize: 13, textAlign: "center", lineHeight: 19 },
});
