import React, { useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { apiSearchDisease } from "@/services/api";
import { SearchBar } from "@/components/SearchBar";
import { SectionCard, BulletList, InfoRow } from "@/components/SectionCard";
import { DisclaimerBanner } from "@/components/DisclaimerBanner";
import type { DiseaseInfo } from "@/types/medicine";

const EXAMPLES = [
  "I have fever", "I have diabetes", "I have migraine",
  "I have high blood pressure", "I have cold and cough",
  "I have stomach ache", "I have insomnia", "I have anxiety",
];

export default function DiseaseScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();

  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<DiseaseInfo | null>(null);
  const [error, setError] = useState<string | null>(null);

  const search = async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed) return;
    Keyboard.dismiss();
    setQuery(trimmed);
    setLoading(true);
    setError(null);
    setResult(null);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    try {
      const data = await apiSearchDisease(trimmed);
      if (data.error) {
        setError(data.error);
      } else {
        setResult(data);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to fetch health information.");
    } finally {
      setLoading(false);
    }
  };

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View style={{ height: topPad + 16 }} />
      <Text style={[styles.title, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>
        Disease Search
      </Text>
      <Text style={[styles.subtitle, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
        Describe your symptoms or condition for general health information
      </Text>

      <SearchBar
        value={query}
        onChangeText={setQuery}
        onSubmit={() => search(query)}
        onClear={() => { setResult(null); setError(null); setQuery(""); }}
        placeholder='e.g. "I have a fever"'
        style={{ marginBottom: 12 }}
      />

      {query.length > 0 && (
        <TouchableOpacity
          style={[styles.searchBtn, { backgroundColor: colors.accent }]}
          onPress={() => search(query)}
          activeOpacity={0.85}
        >
          <Feather name="search" size={16} color="#fff" />
          <Text style={[styles.searchBtnText, { fontFamily: "Inter_600SemiBold" }]}>Get Health Info</Text>
        </TouchableOpacity>
      )}

      {!result && !loading && !error && (
        <View style={styles.examples}>
          <Text style={[styles.examplesTitle, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>
            Common searches
          </Text>
          <View style={styles.chipRow}>
            {EXAMPLES.map((ex, i) => (
              <TouchableOpacity
                key={i}
                style={[styles.chip, { backgroundColor: colors.accent + "15", borderColor: colors.accent + "30" }]}
                onPress={() => search(ex)}
              >
                <Text style={[styles.chipText, { color: colors.accent, fontFamily: "Inter_400Regular" }]}>{ex}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}

      {loading && (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.accent} />
          <Text style={[styles.loadingText, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
            Analyzing your health concern...
          </Text>
        </View>
      )}

      {error && (
        <View style={[styles.errorCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Feather name="alert-circle" size={20} color={colors.destructive} />
          <Text style={[styles.errorText, { color: colors.destructive, fontFamily: "Inter_400Regular" }]}>
            {error}
          </Text>
          <TouchableOpacity onPress={() => search(query)}>
            <Text style={[{ color: colors.primary, fontFamily: "Inter_600SemiBold", fontSize: 14 }]}>Retry</Text>
          </TouchableOpacity>
        </View>
      )}

      {result && (
        <View style={styles.results}>
          <View style={[styles.conditionHeader, { backgroundColor: colors.accent + "15", borderColor: colors.accent + "30" }]}>
            <Feather name="activity" size={20} color={colors.accent} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.conditionLabel, { color: colors.accent, fontFamily: "Inter_500Medium" }]}>
                Possible Condition
              </Text>
              <Text style={[styles.conditionName, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>
                {result.condition}
              </Text>
            </View>
          </View>

          {result.description && (
            <View style={[styles.descCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.descText, { color: colors.foreground, fontFamily: "Inter_400Regular" }]}>
                {result.description}
              </Text>
            </View>
          )}

          {result.emergency_signs && result.emergency_signs.length > 0 && (
            <SectionCard title="Emergency Warning Signs" icon="alert-triangle" iconColor={colors.destructive}>
              <BulletList items={result.emergency_signs} color={colors.destructive} />
            </SectionCard>
          )}

          {result.precautions && result.precautions.length > 0 && (
            <SectionCard title="Precautions" icon="shield" iconColor={colors.primary}>
              <BulletList items={result.precautions} />
            </SectionCard>
          )}

          {result.medicine_categories && result.medicine_categories.length > 0 && (
            <SectionCard title="General Medicine Categories" icon="package" iconColor="#8B5CF6">
              <Text style={[styles.categoryNote, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
                General OTC categories (consult a pharmacist for specific products):
              </Text>
              <BulletList items={result.medicine_categories} color="#8B5CF6" />
            </SectionCard>
          )}

          {result.lifestyle_advice && result.lifestyle_advice.length > 0 && (
            <SectionCard title="Lifestyle Advice" icon="sun" iconColor={colors.accent}>
              <BulletList items={result.lifestyle_advice} color={colors.accent} />
            </SectionCard>
          )}

          {result.home_remedies && result.home_remedies.length > 0 && (
            <SectionCard title="Home Remedies" icon="home" iconColor="#0EA5E9">
              <BulletList items={result.home_remedies} color="#0EA5E9" />
            </SectionCard>
          )}

          {result.diet_recommendations && result.diet_recommendations.length > 0 && (
            <SectionCard title="Diet Recommendations" icon="coffee" iconColor="#F59E0B">
              <BulletList items={result.diet_recommendations} color="#F59E0B" />
            </SectionCard>
          )}

          {result.when_to_consult && (
            <SectionCard title="When to See a Doctor" icon="user" iconColor={colors.primary}>
              <Text style={[styles.consultText, { color: colors.foreground, fontFamily: "Inter_400Regular" }]}>
                {result.when_to_consult}
              </Text>
            </SectionCard>
          )}

          <DisclaimerBanner text={result.disclaimer} />
        </View>
      )}

      <View style={{ height: Platform.OS === "web" ? 34 : insets.bottom + 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: 20 },
  title: { fontSize: 26, marginBottom: 6 },
  subtitle: { fontSize: 14, lineHeight: 20, marginBottom: 20 },
  searchBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: 50,
    borderRadius: 14,
    gap: 8,
    marginBottom: 20,
  },
  searchBtnText: { color: "#fff", fontSize: 15 },
  examples: { marginTop: 4 },
  examplesTitle: { fontSize: 13, letterSpacing: 0.5, marginBottom: 10 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
  chipText: { fontSize: 13 },
  loadingContainer: { alignItems: "center", paddingVertical: 40, gap: 16 },
  loadingText: { fontSize: 14 },
  errorCard: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  errorText: { flex: 1, fontSize: 14 },
  results: { marginTop: 16 },
  conditionHeader: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    marginBottom: 12,
    gap: 12,
  },
  conditionLabel: { fontSize: 11, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 2 },
  conditionName: { fontSize: 20 },
  descCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    marginBottom: 12,
  },
  descText: { fontSize: 14, lineHeight: 22 },
  categoryNote: { fontSize: 12, marginBottom: 10, lineHeight: 16 },
  consultText: { fontSize: 14, lineHeight: 20 },
});
