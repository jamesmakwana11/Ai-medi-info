import React, { useMemo, useState } from "react";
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
import { apiCompareMedicines } from "@/services/api";
import { SearchBar } from "@/components/SearchBar";
import { DisclaimerBanner } from "@/components/DisclaimerBanner";
import { BulletList } from "@/components/SectionCard";
import type { ComparisonResult } from "@/types/medicine";


const MEDICINE_SUGGESTIONS = [
  "Paracetamol", "Dolo 650", "Crocin", "Calpol", "Ibuprofen",
  "Brufen", "Amoxicillin", "Azithromycin", "Metformin", "Atorvastatin",
  "Omeprazole", "Pantoprazole", "Rabeprazole", "Aspirin", "Clopidogrel",
  "Cetirizine", "Levocetirizine", "Montelukast", "Loratadine",
  "ORS", "Ondansetron", "Domperidone", "Diclofenac", "Naproxen",
  "Vitamin D3", "Calcium", "Losartan", "Amlodipine", "Telmisartan",
].filter((name) => name.trim().length > 0);

function getMedicineSuggestions(value: string): string[] {
  const query = value.trim().toLowerCase();
  if (query.length < 2) return [];
  return MEDICINE_SUGGESTIONS
    .filter((name) => name.toLowerCase().includes(query))
    .sort((a, b) => {
      const aStarts = a.toLowerCase().startsWith(query) ? 0 : 1;
      const bStarts = b.toLowerCase().startsWith(query) ? 0 : 1;
      return aStarts - bStarts || a.localeCompare(b);
    })
    .slice(0, 6);
}
interface CompareColumnProps {
  med: ComparisonResult["medicine1"] | ComparisonResult["medicine2"];
  side: "left" | "right";
}

function CompareColumn({ med, side }: CompareColumnProps) {
  const colors = useColors();
  const color = side === "left" ? colors.primary : colors.accent;

  return (
    <View style={[styles.column, { borderColor: color + "30" }]}>
      <View style={[styles.columnHeader, { backgroundColor: color + "15" }]}>
        <Text style={[styles.columnName, { color, fontFamily: "Inter_700Bold" }]} numberOfLines={2}>
          {med.name}
        </Text>
        <Text style={[styles.columnGeneric, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]} numberOfLines={1}>
          {med.generic_name}
        </Text>
      </View>

      <View style={styles.columnBody}>
        <CompareRow label="Dosage" value={med.dosage} />
        <CompareRow label="Strength" value={med.strength} />
        <CompareRow label="Food Timing" value={med.food_timing} />
        <CompareRow label="Rx Required" value={med.prescription_required ? "Yes" : "No"} valueColor={med.prescription_required ? colors.destructive : colors.accent} />

        <Text style={[styles.rowLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>
          Uses
        </Text>
        {med.uses.slice(0, 3).map((u, i) => (
          <Text key={i} style={[styles.bulletItem, { color: colors.foreground, fontFamily: "Inter_400Regular" }]}>
            • {u}
          </Text>
        ))}

        <Text style={[styles.rowLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium", marginTop: 10 }]}>
          Side Effects
        </Text>
        {med.side_effects.slice(0, 3).map((s, i) => (
          <Text key={i} style={[styles.bulletItem, { color: colors.destructive, fontFamily: "Inter_400Regular" }]}>
            • {s}
          </Text>
        ))}

        <Text style={[styles.rowLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium", marginTop: 10 }]}>
          How it works
        </Text>
        <Text style={[styles.howItWorks, { color: colors.foreground, fontFamily: "Inter_400Regular" }]} numberOfLines={4}>
          {med.how_it_works}
        </Text>
      </View>
    </View>
  );
}

function CompareRow({ label, value, valueColor }: { label: string; value: string; valueColor?: string }) {
  const colors = useColors();
  if (!value || value === "Information not available") return null;
  return (
    <View style={styles.compareRow}>
      <Text style={[styles.rowLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>
        {label}
      </Text>
      <Text style={[styles.rowValue, { color: valueColor ?? colors.foreground, fontFamily: "Inter_400Regular" }]} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}

export default function CompareScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();

  const [med1, setMed1] = useState("");
  const [med2, setMed2] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ComparisonResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const suggestions1 = useMemo(() => getMedicineSuggestions(med1), [med1]);
  const suggestions2 = useMemo(() => getMedicineSuggestions(med2), [med2]);

  const compare = async () => {
    if (!med1.trim() || !med2.trim()) return;
    Keyboard.dismiss();
    setLoading(true);
    setError(null);
    setResult(null);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    try {
      const data = await apiCompareMedicines(med1.trim(), med2.trim());
      if (data.error) {
        setError(data.error);
      } else {
        setResult(data);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to compare medicines. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const canCompare = med1.trim().length > 1 && med2.trim().length > 1;

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View style={{ height: topPad + 16 }} />
      <Text style={[styles.title, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>
        Compare Medicines
      </Text>
      <Text style={[styles.subtitle, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
        Enter two medicine names to compare side by side
      </Text>

      {/* Input Fields */}
      <View style={styles.inputSection}>
        <View style={styles.inputRow}>
          <View style={[styles.inputLabel, { backgroundColor: colors.primary + "15" }]}>
            <Text style={[styles.inputLabelText, { color: colors.primary, fontFamily: "Inter_700Bold" }]}>A</Text>
          </View>
          <View style={styles.autocompleteWrap}>
            <SearchBar
              value={med1}
              onChangeText={setMed1}
              onSubmit={canCompare ? compare : undefined}
              placeholder="First medicine, e.g. Aspirin"
              style={styles.inputFlex}
            />
            {suggestions1.length > 0 && (
              <View style={[styles.suggestionList, { backgroundColor: colors.card, borderColor: colors.border }]}>
                {suggestions1.map((name) => (
                  <TouchableOpacity
                    key={name}
                    style={[styles.autocompleteItem, { borderBottomColor: colors.border }]}
                    onPress={() => { setMed1(name); Keyboard.dismiss(); }}
                  >
                    <Feather name="search" size={14} color={colors.mutedForeground} />
                    <Text style={[styles.autocompleteText, { color: colors.foreground, fontFamily: "Inter_400Regular" }]}>{name}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        </View>

        <View style={styles.vsRow}>
          <View style={[styles.vsDivider, { backgroundColor: colors.border }]} />
          <View style={[styles.vsBadge, { backgroundColor: colors.secondary }]}>
            <Text style={[styles.vsText, { color: colors.mutedForeground, fontFamily: "Inter_700Bold" }]}>VS</Text>
          </View>
          <View style={[styles.vsDivider, { backgroundColor: colors.border }]} />
        </View>

        <View style={styles.inputRow}>
          <View style={[styles.inputLabel, { backgroundColor: colors.accent + "15" }]}>
            <Text style={[styles.inputLabelText, { color: colors.accent, fontFamily: "Inter_700Bold" }]}>B</Text>
          </View>
          <View style={styles.autocompleteWrap}>
            <SearchBar
              value={med2}
              onChangeText={setMed2}
              onSubmit={canCompare ? compare : undefined}
              placeholder="Second medicine, e.g. Ibuprofen"
              style={styles.inputFlex}
            />
            {suggestions2.length > 0 && (
              <View style={[styles.suggestionList, { backgroundColor: colors.card, borderColor: colors.border }]}>
                {suggestions2.map((name) => (
                  <TouchableOpacity
                    key={name}
                    style={[styles.autocompleteItem, { borderBottomColor: colors.border }]}
                    onPress={() => { setMed2(name); Keyboard.dismiss(); }}
                  >
                    <Feather name="search" size={14} color={colors.mutedForeground} />
                    <Text style={[styles.autocompleteText, { color: colors.foreground, fontFamily: "Inter_400Regular" }]}>{name}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        </View>
      </View>

      <TouchableOpacity
        style={[
          styles.compareBtn,
          { backgroundColor: canCompare && !loading ? colors.primary : colors.muted },
        ]}
        onPress={compare}
        disabled={!canCompare || loading}
        activeOpacity={0.85}
      >
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <>
            <Feather name="columns" size={18} color={canCompare ? "#fff" : colors.mutedForeground} />
            <Text style={[styles.compareBtnText, { color: canCompare ? "#fff" : colors.mutedForeground, fontFamily: "Inter_600SemiBold" }]}>
              Compare
            </Text>
          </>
        )}
      </TouchableOpacity>

      {loading && (
        <Text style={[styles.loadingText, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
          Analyzing both medicines with AI...
        </Text>
      )}

      {error && (
        <View style={[styles.errorCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Feather name="alert-circle" size={18} color={colors.destructive} />
          <Text style={[styles.errorText, { color: colors.destructive, fontFamily: "Inter_400Regular" }]}>
            {error}
          </Text>
        </View>
      )}

      {result && (
        <View style={styles.results}>
          {/* Side by Side Columns */}
          <View style={styles.columnsRow}>
            <CompareColumn med={result.medicine1} side="left" />
            <CompareColumn med={result.medicine2} side="right" />
          </View>

          {/* Comparison Notes */}
          {result.comparison && (
            <View style={[styles.notesCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.notesTitle, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>
                Comparison Analysis
              </Text>

              {result.comparison.similarities && result.comparison.similarities.length > 0 && (
                <View style={styles.notesSection}>
                  <View style={styles.notesSectionHeader}>
                    <Feather name="link" size={14} color={colors.primary} />
                    <Text style={[styles.notesSectionTitle, { color: colors.primary, fontFamily: "Inter_600SemiBold" }]}>
                      Similarities
                    </Text>
                  </View>
                  <BulletList items={result.comparison.similarities} color={colors.primary} />
                </View>
              )}

              {result.comparison.differences && result.comparison.differences.length > 0 && (
                <View style={styles.notesSection}>
                  <View style={styles.notesSectionHeader}>
                    <Feather name="git-branch" size={14} color={colors.accent} />
                    <Text style={[styles.notesSectionTitle, { color: colors.accent, fontFamily: "Inter_600SemiBold" }]}>
                      Key Differences
                    </Text>
                  </View>
                  <BulletList items={result.comparison.differences} color={colors.accent} />
                </View>
              )}

              {result.comparison.which_is_better_for && (
                <View style={styles.notesSection}>
                  <Text style={[styles.rowLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>
                    Which is better for?
                  </Text>
                  <Text style={[{ color: colors.foreground, fontSize: 14, lineHeight: 20, fontFamily: "Inter_400Regular" }]}>
                    {result.comparison.which_is_better_for}
                  </Text>
                </View>
              )}

              {result.comparison.recommendation && (
                <View style={[styles.recommendationBox, { backgroundColor: colors.warning + "12", borderColor: colors.warning + "30" }]}>
                  <Feather name="alert-triangle" size={14} color={colors.warning} />
                  <Text style={[styles.recommendationText, { color: colors.foreground, fontFamily: "Inter_400Regular" }]}>
                    {result.comparison.recommendation}
                  </Text>
                </View>
              )}
            </View>
          )}

          <DisclaimerBanner text={result.disclaimer} />
        </View>
      )}

      {/* Empty state with suggestions */}
      {!result && !loading && !error && (
        <View style={styles.suggestions}>
          <Text style={[styles.suggestionsTitle, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>
            Popular comparisons
          </Text>
          {[
            ["Paracetamol", "Ibuprofen"],
            ["Aspirin", "Clopidogrel"],
            ["Metformin", "Glipizide"],
            ["Omeprazole", "Pantoprazole"],
          ].map(([a, b], i) => (
            <TouchableOpacity
              key={i}
              style={[styles.suggestion, { backgroundColor: colors.card, borderColor: colors.border }]}
              onPress={() => { setMed1(a); setMed2(b); }}
            >
              <Text style={[styles.suggestionText, { color: colors.primary, fontFamily: "Inter_500Medium" }]}>{a}</Text>
              <Text style={[{ color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}> vs </Text>
              <Text style={[styles.suggestionText, { color: colors.accent, fontFamily: "Inter_500Medium" }]}>{b}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      <View style={{ height: Platform.OS === "web" ? 34 : insets.bottom + 80 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: 20 },
  title: { fontSize: 26, marginBottom: 6 },
  subtitle: { fontSize: 14, lineHeight: 20, marginBottom: 20 },
  inputSection: { gap: 0, marginBottom: 16 },
  inputRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  inputLabel: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  inputLabelText: { fontSize: 18 },
  inputFlex: { flex: 1 },
  autocompleteWrap: { flex: 1, position: "relative", zIndex: 5 },
  suggestionList: { borderWidth: 1, borderRadius: 12, marginTop: 5, overflow: "hidden" },
  autocompleteItem: { minHeight: 42, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 9, borderBottomWidth: StyleSheet.hairlineWidth },
  autocompleteText: { fontSize: 14 },
  vsRow: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 10,
    paddingLeft: 48,
  },
  vsDivider: { flex: 1, height: 1 },
  vsBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 20,
    marginHorizontal: 10,
  },
  vsText: { fontSize: 12 },
  compareBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: 54,
    borderRadius: 14,
    gap: 10,
    marginBottom: 20,
  },
  compareBtnText: { fontSize: 16 },
  loadingText: { textAlign: "center", fontSize: 14, marginBottom: 16 },
  errorCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    gap: 10,
    marginBottom: 16,
  },
  errorText: { flex: 1, fontSize: 14 },
  results: {},
  columnsRow: { flexDirection: "row", gap: 10, marginBottom: 16 },
  column: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    overflow: "hidden",
  },
  columnHeader: {
    padding: 12,
  },
  columnName: { fontSize: 15, marginBottom: 3 },
  columnGeneric: { fontSize: 11 },
  columnBody: { padding: 12, gap: 4 },
  compareRow: { marginBottom: 8 },
  rowLabel: { fontSize: 11, textTransform: "uppercase", letterSpacing: 0.3, marginBottom: 3 },
  rowValue: { fontSize: 13, lineHeight: 18 },
  bulletItem: { fontSize: 12, lineHeight: 17, marginBottom: 2 },
  howItWorks: { fontSize: 12, lineHeight: 17 },
  notesCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    marginBottom: 16,
    gap: 14,
  },
  notesTitle: { fontSize: 16 },
  notesSection: { gap: 8 },
  notesSectionHeader: { flexDirection: "row", alignItems: "center", gap: 6 },
  notesSectionTitle: { fontSize: 13 },
  recommendationBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  recommendationText: { flex: 1, fontSize: 13, lineHeight: 18 },
  suggestions: { marginTop: 8, gap: 8 },
  suggestionsTitle: { fontSize: 13, marginBottom: 4 },
  suggestion: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  suggestionText: { fontSize: 14 },
});
