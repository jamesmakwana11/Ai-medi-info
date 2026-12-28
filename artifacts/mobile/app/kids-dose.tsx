import React, { useState } from "react";
import {
  ActivityIndicator, Platform, ScrollView, StyleSheet,
  Text, TextInput, TouchableOpacity, View,
} from "react-native";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { apiKidsDose } from "@/services/api";
import { RateLimitError } from "@/services/api";
import type { KidsDoseResult } from "@/types/medicine";

export default function KidsDoseScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [medicine, setMedicine] = useState("");
  const [ageYears, setAgeYears] = useState("");
  const [ageMonths, setAgeMonths] = useState("");
  const [weight, setWeight] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<KidsDoseResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const calculate = async () => {
    if (!medicine.trim()) { setError("Enter medicine name"); return; }
    if (!weight || parseFloat(weight) <= 0) { setError("Enter valid weight"); return; }
    const yrs = parseInt(ageYears) || 0;
    const mos = parseInt(ageMonths) || 0;
    if (yrs === 0 && mos === 0) { setError("Enter child's age"); return; }

    setLoading(true); setError(null); setResult(null);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const data = await apiKidsDose(medicine.trim(), yrs, mos, parseFloat(weight));
      if (data.error) setError(data.error);
      else setResult(data);
    } catch (e) {
      if (e instanceof RateLimitError) setError(`Rate limit – wait ${e.retryAfter}s and retry`);
      else setError(e instanceof Error ? e.message : "Failed. Please try again.");
    } finally { setLoading(false); }
  };

  return (
    <ScrollView style={[styles.root, { backgroundColor: colors.background }]} contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
      <View style={{ height: topPad + 8 }} />
      <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
        <Feather name="arrow-left" size={22} color={colors.foreground} />
      </TouchableOpacity>

      <Text style={[styles.title, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>Kids Safe Dose 👶</Text>
      <Text style={[styles.subtitle, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
        Enter your child's details to get age & weight appropriate dosage
      </Text>

      {/* Form */}
      <View style={[styles.form, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.label, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>Medicine Name</Text>
        <TextInput style={[styles.input, { color: colors.foreground, backgroundColor: colors.secondary, borderColor: colors.border, fontFamily: "Inter_400Regular" }]}
          placeholder="e.g. Paracetamol, Ibuprofen" placeholderTextColor={colors.mutedForeground}
          value={medicine} onChangeText={setMedicine} />

        <Text style={[styles.label, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>Child's Age</Text>
        <View style={styles.ageRow}>
          <View style={{ flex: 1 }}>
            <TextInput style={[styles.input, { color: colors.foreground, backgroundColor: colors.secondary, borderColor: colors.border, fontFamily: "Inter_400Regular" }]}
              placeholder="Years" placeholderTextColor={colors.mutedForeground}
              keyboardType="numeric" value={ageYears} onChangeText={setAgeYears} />
            <Text style={[styles.ageUnit, { color: colors.mutedForeground }]}>Years</Text>
          </View>
          <View style={{ flex: 1 }}>
            <TextInput style={[styles.input, { color: colors.foreground, backgroundColor: colors.secondary, borderColor: colors.border, fontFamily: "Inter_400Regular" }]}
              placeholder="Months" placeholderTextColor={colors.mutedForeground}
              keyboardType="numeric" value={ageMonths} onChangeText={setAgeMonths} />
            <Text style={[styles.ageUnit, { color: colors.mutedForeground }]}>Months</Text>
          </View>
        </View>

        <Text style={[styles.label, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>Child's Weight</Text>
        <TextInput style={[styles.input, { color: colors.foreground, backgroundColor: colors.secondary, borderColor: colors.border, fontFamily: "Inter_400Regular" }]}
          placeholder="Weight in kg (e.g. 12.5)" placeholderTextColor={colors.mutedForeground}
          keyboardType="decimal-pad" value={weight} onChangeText={setWeight} />
      </View>

      {error && (
        <View style={[styles.errorCard, { backgroundColor: colors.card, borderColor: colors.destructive + "40" }]}>
          <Feather name="alert-circle" size={16} color={colors.destructive} />
          <Text style={[styles.errorText, { color: colors.destructive, fontFamily: "Inter_400Regular" }]}>{error}</Text>
        </View>
      )}

      <TouchableOpacity
        onPress={() => void calculate()}
        disabled={loading}
        style={[styles.calcBtn, { backgroundColor: loading ? colors.muted : "#10B981" }]}
      >
        {loading ? <ActivityIndicator color="#fff" /> : <Feather name="check-circle" size={18} color="#fff" />}
        <Text style={[styles.calcBtnText, { fontFamily: "Inter_600SemiBold" }]}>
          {loading ? "Calculating…" : "Calculate Safe Dose"}
        </Text>
      </TouchableOpacity>

      {result && (
        <View style={styles.resultSection}>
          {/* Safety badge */}
          <View style={[styles.safetyBadge, {
            backgroundColor: result.safe_for_age ? "#10B98115" : "#EF444415",
            borderColor: result.safe_for_age ? "#10B981" : "#EF4444",
          }]}>
            <Feather name={result.safe_for_age ? "check-circle" : "x-circle"} size={20}
              color={result.safe_for_age ? "#10B981" : "#EF4444"} />
            <Text style={[styles.safetyText, { color: result.safe_for_age ? "#10B981" : "#EF4444", fontFamily: "Inter_700Bold" }]}>
              {result.safe_for_age ? "Generally Safe for this age" : "⚠️ Consult Doctor — May not be safe"}
            </Text>
          </View>

          <View style={[styles.resultCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.resultTitle, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>{result.medicine}</Text>

            <View style={[styles.doseHighlight, { backgroundColor: "#10B98115", borderColor: "#10B98130" }]}>
              <Text style={[styles.doseLabel, { color: "#10B981", fontFamily: "Inter_500Medium" }]}>Recommended Dose</Text>
              <Text style={[styles.doseValue, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>{result.recommended_dose}</Text>
              <Text style={[styles.doseFreq, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>{result.frequency}</Text>
            </View>

            {[
              { label: "Form", value: result.form },
              { label: "Max Daily Dose", value: result.max_daily_dose },
              { label: "Dose per kg", value: result.dose_per_kg },
              { label: "Age Group Notes", value: result.age_group_notes },
            ].filter((r) => r.value && r.value !== "Information not available").map((row, i) => (
              <View key={i} style={[styles.infoRow, { borderTopColor: colors.border }]}>
                <Text style={[styles.infoLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>{row.label}</Text>
                <Text style={[styles.infoValue, { color: colors.foreground, fontFamily: "Inter_400Regular" }]}>{row.value}</Text>
              </View>
            ))}

            {result.warnings && result.warnings.length > 0 && (
              <View style={[styles.warningBox, { backgroundColor: "#F59E0B10", borderColor: "#F59E0B30" }]}>
                <Text style={[styles.warningTitle, { color: "#F59E0B", fontFamily: "Inter_600SemiBold" }]}>⚠️ Warnings</Text>
                {result.warnings.map((w, i) => (
                  <Text key={i} style={[styles.warningText, { color: colors.foreground, fontFamily: "Inter_400Regular" }]}>• {w}</Text>
                ))}
              </View>
            )}

            {result.must_consult_doctor && (
              <View style={[styles.doctorBanner, { backgroundColor: "#EF444415" }]}>
                <Feather name="user" size={14} color="#EF4444" />
                <Text style={[styles.doctorText, { color: "#EF4444", fontFamily: "Inter_600SemiBold" }]}>
                  Always consult a pediatrician before giving this medicine
                </Text>
              </View>
            )}
          </View>

          <Text style={[styles.disclaimer, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
            {result.disclaimer}
          </Text>
        </View>
      )}

      <View style={{ height: insets.bottom + 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  body: { paddingHorizontal: 20 },
  backBtn: { padding: 6, marginBottom: 12 },
  title: { fontSize: 26, marginBottom: 6 },
  subtitle: { fontSize: 14, lineHeight: 20, marginBottom: 20 },
  form: { borderRadius: 18, borderWidth: 1, padding: 18, gap: 8, marginBottom: 16 },
  label: { fontSize: 12, textTransform: "uppercase", letterSpacing: 0.5, marginTop: 8 },
  input: { borderWidth: 1, borderRadius: 12, padding: 12, fontSize: 15 },
  ageRow: { flexDirection: "row", gap: 10 },
  ageUnit: { fontSize: 11, textAlign: "center", marginTop: 4 },
  errorCard: { flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 12, borderWidth: 1, padding: 14, marginBottom: 16 },
  errorText: { flex: 1, fontSize: 14 },
  calcBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", height: 54, borderRadius: 14, gap: 10, marginBottom: 20 },
  calcBtnText: { color: "#fff", fontSize: 16 },
  resultSection: { gap: 14 },
  safetyBadge: { flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 14, borderWidth: 1.5, padding: 14 },
  safetyText: { fontSize: 14, flex: 1 },
  resultCard: { borderRadius: 18, borderWidth: 1, padding: 18, gap: 10 },
  resultTitle: { fontSize: 20, marginBottom: 4 },
  doseHighlight: { borderRadius: 14, borderWidth: 1, padding: 14, gap: 4 },
  doseLabel: { fontSize: 12, textTransform: "uppercase", letterSpacing: 0.5 },
  doseValue: { fontSize: 22 },
  doseFreq: { fontSize: 14 },
  infoRow: { flexDirection: "row", justifyContent: "space-between", paddingTop: 10, borderTopWidth: 0.5 },
  infoLabel: { fontSize: 13 },
  infoValue: { fontSize: 13, flex: 1, textAlign: "right", paddingLeft: 16 },
  warningBox: { borderRadius: 12, borderWidth: 1, padding: 14, gap: 6 },
  warningTitle: { fontSize: 14, marginBottom: 4 },
  warningText: { fontSize: 13, lineHeight: 18 },
  doctorBanner: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 10, padding: 12 },
  doctorText: { fontSize: 13, flex: 1 },
  disclaimer: { fontSize: 12, lineHeight: 17, textAlign: "center" },
});
