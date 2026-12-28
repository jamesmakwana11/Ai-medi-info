import React, { useState } from "react";
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { apiCheckInteractions, RateLimitError } from "@/services/api";
import { DisclaimerBanner } from "@/components/DisclaimerBanner";
import type { InteractionResult, DrugInteraction } from "@/types/medicine";

const SEVERITY_CONFIG = {
  major: { color: "#EF4444", bg: "#EF444415", label: "Major", icon: "alert-octagon" as const },
  moderate: { color: "#F59E0B", bg: "#F59E0B15", label: "Moderate", icon: "alert-triangle" as const },
  minor: { color: "#10B981", bg: "#10B98115", label: "Minor", icon: "info" as const },
};

const SAFETY_CONFIG = {
  safe: { color: "#10B981", bg: "#10B98115", icon: "check-circle" as const, label: "No significant interactions found" },
  caution: { color: "#F59E0B", bg: "#F59E0B15", icon: "alert-triangle" as const, label: "Some interactions — use with caution" },
  dangerous: { color: "#EF4444", bg: "#EF444415", icon: "alert-octagon" as const, label: "Dangerous combination — consult a doctor" },
};

function InteractionCard({ interaction, colors }: { interaction: DrugInteraction; colors: ReturnType<typeof useColors> }) {
  const cfg = SEVERITY_CONFIG[interaction.severity];
  return (
    <View style={[styles.interactionCard, { backgroundColor: cfg.bg, borderColor: cfg.color + "40" }]}>
      <View style={styles.interactionHeader}>
        <Feather name={cfg.icon} size={16} color={cfg.color} />
        <Text style={[styles.interactionPair, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>
          {interaction.pair[0]} + {interaction.pair[1]}
        </Text>
        <View style={[styles.severityBadge, { backgroundColor: cfg.color + "25" }]}>
          <Text style={[styles.severityText, { color: cfg.color, fontFamily: "Inter_600SemiBold" }]}>
            {cfg.label}
          </Text>
        </View>
      </View>
      <Text style={[styles.interactionDesc, { color: colors.foreground, fontFamily: "Inter_400Regular" }]}>
        {interaction.description}
      </Text>
      <View style={[styles.adviceBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Feather name="info" size={13} color={colors.mutedForeground} />
        <Text style={[styles.adviceText, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
          {interaction.advice}
        </Text>
      </View>
    </View>
  );
}

export default function InteractionScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();

  const [medicines, setMedicines] = useState<string[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<InteractionResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryAfter, setRetryAfter] = useState(0);

  const addMedicine = () => {
    const trimmed = input.trim();
    if (!trimmed) return;
    if (medicines.length >= 5) return;
    if (medicines.some((m) => m.toLowerCase() === trimmed.toLowerCase())) {
      setInput("");
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setMedicines([...medicines, trimmed]);
    setInput("");
    setResult(null);
    setError(null);
  };

  const removeMedicine = (idx: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setMedicines(medicines.filter((_, i) => i !== idx));
    setResult(null);
    setError(null);
  };

  const checkInteractions = async () => {
    if (medicines.length < 2) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setLoading(true);
    setError(null);
    setResult(null);
    setRetryAfter(0);
    try {
      const data = await apiCheckInteractions(medicines);
      if (data.error) setError(data.error);
      else setResult(data);
    } catch (e) {
      if (e instanceof RateLimitError) {
        setRetryAfter(e.retryAfter);
        setError(`Rate limit reached. Please wait ${e.retryAfter}s.`);
      } else {
        setError(e instanceof Error ? e.message : "Failed to check interactions.");
      }
    } finally {
      setLoading(false);
    }
  };

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const safetyCfg = result ? SAFETY_CONFIG[result.overall_safety] : null;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPad, backgroundColor: colors.background, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <View>
          <Text style={[styles.headerTitle, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>
            Drug Interaction
          </Text>
          <Text style={[styles.headerSub, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
            Check if medicines are safe together
          </Text>
        </View>
        <View style={[styles.headerIcon, { backgroundColor: "#8B5CF6" + "15" }]}>
          <Feather name="link" size={20} color="#8B5CF6" />
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.body, { paddingBottom: Platform.OS === "web" ? 40 : insets.bottom + 40 }]}
        keyboardShouldPersistTaps="handled"
      >
        {/* Input section */}
        <View style={[styles.inputCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.inputLabel, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>
            Add Medicines (2–5)
          </Text>
          <View style={styles.inputRow}>
            <TextInput
              style={[
                styles.textInput,
                {
                  color: colors.foreground,
                  backgroundColor: colors.secondary,
                  borderColor: colors.border,
                  fontFamily: "Inter_400Regular",
                },
              ]}
              value={input}
              onChangeText={setInput}
              placeholder="Enter medicine name…"
              placeholderTextColor={colors.mutedForeground}
              onSubmitEditing={addMedicine}
              returnKeyType="done"
              editable={medicines.length < 5}
            />
            <TouchableOpacity
              style={[
                styles.addBtn,
                {
                  backgroundColor:
                    input.trim() && medicines.length < 5 ? "#8B5CF6" : colors.secondary,
                },
              ]}
              onPress={addMedicine}
              disabled={!input.trim() || medicines.length >= 5}
            >
              <Feather name="plus" size={20} color={input.trim() && medicines.length < 5 ? "#fff" : colors.mutedForeground} />
            </TouchableOpacity>
          </View>

          {/* Medicine chips */}
          {medicines.length > 0 && (
            <View style={styles.chipContainer}>
              {medicines.map((med, idx) => (
                <View key={idx} style={[styles.medicineChip, { backgroundColor: "#8B5CF6" + "15", borderColor: "#8B5CF6" + "40" }]}>
                  <Text style={[styles.chipName, { color: "#8B5CF6", fontFamily: "Inter_500Medium" }]}>{med}</Text>
                  <TouchableOpacity onPress={() => removeMedicine(idx)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <Feather name="x" size={14} color="#8B5CF6" />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}

          {medicines.length < 2 && (
            <Text style={[styles.hintText, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
              {medicines.length === 0 ? "Add at least 2 medicines to check" : "Add 1 more medicine to check"}
            </Text>
          )}
        </View>

        {/* Check button */}
        <TouchableOpacity
          style={[
            styles.checkBtn,
            {
              backgroundColor: medicines.length >= 2 && !loading ? "#8B5CF6" : colors.secondary,
            },
          ]}
          onPress={() => void checkInteractions()}
          disabled={medicines.length < 2 || loading}
          activeOpacity={0.85}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <Feather name="shield" size={18} color={medicines.length >= 2 ? "#fff" : colors.mutedForeground} />
              <Text
                style={[
                  styles.checkBtnText,
                  {
                    color: medicines.length >= 2 ? "#fff" : colors.mutedForeground,
                    fontFamily: "Inter_600SemiBold",
                  },
                ]}
              >
                Check Interactions
              </Text>
            </>
          )}
        </TouchableOpacity>

        {/* Error */}
        {error && !loading && (
          <View style={[styles.errorCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Feather name="alert-circle" size={20} color={colors.destructive} />
            <Text style={[styles.errorText, { color: colors.destructive, fontFamily: "Inter_400Regular" }]}>
              {error}
            </Text>
          </View>
        )}

        {/* Results */}
        {result && !loading && (
          <>
            {/* Overall safety banner */}
            {safetyCfg && (
              <View style={[styles.safetyBanner, { backgroundColor: safetyCfg.bg, borderColor: safetyCfg.color + "40" }]}>
                <Feather name={safetyCfg.icon} size={24} color={safetyCfg.color} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.safetyLabel, { color: safetyCfg.color, fontFamily: "Inter_700Bold" }]}>
                    {safetyCfg.label}
                  </Text>
                  <Text style={[styles.safetySummary, { color: colors.foreground, fontFamily: "Inter_400Regular" }]}>
                    {result.summary}
                  </Text>
                </View>
              </View>
            )}

            {/* Interactions */}
            {result.interactions.length > 0 ? (
              <View style={styles.section}>
                <Text style={[styles.sectionTitle, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>
                  Interactions Found ({result.interactions.length})
                </Text>
                {result.interactions.map((interaction, idx) => (
                  <InteractionCard key={idx} interaction={interaction} colors={colors} />
                ))}
              </View>
            ) : (
              <View style={[styles.noInteractionCard, { backgroundColor: "#10B98115", borderColor: "#10B98140" }]}>
                <Feather name="check-circle" size={20} color="#10B981" />
                <Text style={[styles.noInteractionText, { color: "#10B981", fontFamily: "Inter_500Medium" }]}>
                  No significant interactions detected between these medicines.
                </Text>
              </View>
            )}

            {/* Safe combinations */}
            {result.safe_combinations && result.safe_combinations.length > 0 && (
              <View style={styles.section}>
                <Text style={[styles.sectionTitle, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>
                  Safe Combinations
                </Text>
                {result.safe_combinations.map((s, i) => (
                  <View key={i} style={styles.safeRow}>
                    <Feather name="check" size={14} color="#10B981" />
                    <Text style={[styles.safeText, { color: colors.foreground, fontFamily: "Inter_400Regular" }]}>{s}</Text>
                  </View>
                ))}
              </View>
            )}

            <DisclaimerBanner text={result.disclaimer} />
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingBottom: 14,
    borderBottomWidth: 0.5,
    gap: 12,
  },
  backBtn: { padding: 6 },
  headerTitle: { fontSize: 20 },
  headerSub: { fontSize: 13, marginTop: 2 },
  headerIcon: { marginLeft: "auto", padding: 10, borderRadius: 12 },
  body: { padding: 16, gap: 12 },
  inputCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  inputLabel: { fontSize: 15 },
  inputRow: { flexDirection: "row", gap: 10 },
  textInput: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 15,
  },
  addBtn: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  chipContainer: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  medicineChip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    gap: 8,
  },
  chipName: { fontSize: 14 },
  hintText: { fontSize: 13 },
  checkBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: 52,
    borderRadius: 16,
    gap: 10,
  },
  checkBtnText: { fontSize: 16 },
  errorCard: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  errorText: { flex: 1, fontSize: 14, lineHeight: 20 },
  safetyBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 14,
  },
  safetyLabel: { fontSize: 16, marginBottom: 4 },
  safetySummary: { fontSize: 14, lineHeight: 20 },
  section: { gap: 10 },
  sectionTitle: { fontSize: 16, marginBottom: 4 },
  interactionCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  interactionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  interactionPair: { flex: 1, fontSize: 14 },
  severityBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 10,
  },
  severityText: { fontSize: 11 },
  interactionDesc: { fontSize: 14, lineHeight: 21 },
  adviceBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    borderRadius: 10,
    borderWidth: 1,
    padding: 10,
    gap: 8,
  },
  adviceText: { flex: 1, fontSize: 13, lineHeight: 19 },
  noInteractionCard: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  noInteractionText: { flex: 1, fontSize: 14, lineHeight: 20 },
  safeRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  safeText: { flex: 1, fontSize: 14, lineHeight: 20 },
});
