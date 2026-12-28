import React, { useState } from "react";
import {
  Platform, ScrollView, StyleSheet, Text,
  TextInput, TouchableOpacity, View,
} from "react-native";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";

interface BMIResult {
  bmi: number; category: string; color: string; ideal_min: number; ideal_max: number;
  bmr: number; tdee: number; healthy_weight_range: string;
}

function calcBMI(heightCm: number, weightKg: number, age: number, gender: "male" | "female", activityLevel: number): BMIResult {
  const h = heightCm / 100;
  const bmi = weightKg / (h * h);

  let category = "Normal weight"; let color = "#10B981";
  if (bmi < 18.5) { category = "Underweight"; color = "#0EA5E9"; }
  else if (bmi < 25) { category = "Normal weight"; color = "#10B981"; }
  else if (bmi < 30) { category = "Overweight"; color = "#F59E0B"; }
  else { category = "Obese"; color = "#EF4444"; }

  const ideal_min = 18.5 * h * h;
  const ideal_max = 24.9 * h * h;

  // Mifflin-St Jeor BMR
  let bmr = 10 * weightKg + 6.25 * heightCm - 5 * age;
  bmr = gender === "male" ? bmr + 5 : bmr - 161;
  const tdee = Math.round(bmr * activityLevel);

  return {
    bmi: Math.round(bmi * 10) / 10,
    category, color,
    ideal_min: Math.round(ideal_min * 10) / 10,
    ideal_max: Math.round(ideal_max * 10) / 10,
    bmr: Math.round(bmr),
    tdee,
    healthy_weight_range: `${Math.round(ideal_min * 10) / 10} – ${Math.round(ideal_max * 10) / 10} kg`,
  };
}

const ACTIVITY_LEVELS = [
  { label: "Sedentary", desc: "Little/no exercise", value: 1.2 },
  { label: "Light", desc: "1-3 days/week", value: 1.375 },
  { label: "Moderate", desc: "3-5 days/week", value: 1.55 },
  { label: "Active", desc: "6-7 days/week", value: 1.725 },
];

const BMI_RANGES = [
  { label: "Underweight", range: "< 18.5", color: "#0EA5E9" },
  { label: "Normal", range: "18.5 – 24.9", color: "#10B981" },
  { label: "Overweight", range: "25 – 29.9", color: "#F59E0B" },
  { label: "Obese", range: "≥ 30", color: "#EF4444" },
];

export default function BMIScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const [age, setAge] = useState("");
  const [gender, setGender] = useState<"male" | "female">("male");
  const [activity, setActivity] = useState(1.375);
  const [result, setResult] = useState<BMIResult | null>(null);
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const calculate = () => {
    const h = parseFloat(height), w = parseFloat(weight), a = parseInt(age) || 25;
    if (!h || !w || h < 50 || h > 250 || w < 10 || w > 500) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setResult(calcBMI(h, w, a, gender, activity));
  };

  const bmiPercent = result ? Math.min(Math.max(((result.bmi - 10) / 30) * 100, 0), 100) : 0;

  return (
    <ScrollView style={[styles.root, { backgroundColor: colors.background }]} contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
      <View style={{ height: topPad + 8 }} />
      <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
        <Feather name="arrow-left" size={22} color={colors.foreground} />
      </TouchableOpacity>
      <Text style={[styles.title, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>BMI & Health Calculator ⚖️</Text>
      <Text style={[styles.subtitle, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
        Calculate your Body Mass Index, ideal weight and calorie needs
      </Text>

      <View style={[styles.form, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.label, { color: colors.mutedForeground }]}>Height (cm)</Text>
            <TextInput style={[styles.input, { color: colors.foreground, backgroundColor: colors.secondary, borderColor: colors.border }]}
              placeholder="170" placeholderTextColor={colors.mutedForeground}
              keyboardType="decimal-pad" value={height} onChangeText={setHeight} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.label, { color: colors.mutedForeground }]}>Weight (kg)</Text>
            <TextInput style={[styles.input, { color: colors.foreground, backgroundColor: colors.secondary, borderColor: colors.border }]}
              placeholder="70" placeholderTextColor={colors.mutedForeground}
              keyboardType="decimal-pad" value={weight} onChangeText={setWeight} />
          </View>
        </View>
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.label, { color: colors.mutedForeground }]}>Age</Text>
            <TextInput style={[styles.input, { color: colors.foreground, backgroundColor: colors.secondary, borderColor: colors.border }]}
              placeholder="25" placeholderTextColor={colors.mutedForeground}
              keyboardType="numeric" value={age} onChangeText={setAge} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.label, { color: colors.mutedForeground }]}>Gender</Text>
            <View style={styles.genderRow}>
              {(["male", "female"] as const).map((g) => (
                <TouchableOpacity key={g} onPress={() => setGender(g)}
                  style={[styles.genderBtn, gender === g && { backgroundColor: colors.primary }]}>
                  <Text style={[styles.genderText, { color: gender === g ? "#fff" : colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>
                    {g === "male" ? "👨 Male" : "👩 Female"}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>

        <Text style={[styles.label, { color: colors.mutedForeground, marginTop: 8 }]}>Activity Level</Text>
        <View style={styles.activityGrid}>
          {ACTIVITY_LEVELS.map((al) => (
            <TouchableOpacity key={al.value} onPress={() => setActivity(al.value)}
              style={[styles.activityBtn, { borderColor: activity === al.value ? colors.primary : colors.border, backgroundColor: activity === al.value ? colors.primary + "15" : colors.secondary }]}>
              <Text style={[styles.activityLabel, { color: activity === al.value ? colors.primary : colors.foreground, fontFamily: "Inter_600SemiBold" }]}>{al.label}</Text>
              <Text style={[styles.activityDesc, { color: colors.mutedForeground }]}>{al.desc}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <TouchableOpacity onPress={calculate} style={[styles.calcBtn, { backgroundColor: colors.primary }]}>
        <Feather name="bar-chart-2" size={18} color="#fff" />
        <Text style={[styles.calcBtnText, { fontFamily: "Inter_600SemiBold" }]}>Calculate BMI</Text>
      </TouchableOpacity>

      {result && (
        <View style={styles.resultSection}>
          {/* BMI Gauge */}
          <View style={[styles.bmiCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.bmiGaugeRow}>
              <View>
                <Text style={[styles.bmiValue, { color: result.color, fontFamily: "Inter_700Bold" }]}>{result.bmi}</Text>
                <Text style={[styles.bmiLabel, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>BMI</Text>
              </View>
              <View style={[styles.categoryBadge, { backgroundColor: result.color + "20" }]}>
                <Text style={[styles.categoryText, { color: result.color, fontFamily: "Inter_700Bold" }]}>{result.category}</Text>
              </View>
            </View>
            <View style={[styles.gauge, { backgroundColor: colors.border }]}>
              <View style={[styles.gaugeBar, { width: `${bmiPercent}%`, backgroundColor: result.color }]} />
              <View style={[styles.gaugeMarker, { left: `${Math.min(Math.max(((18.5 - 10) / 30) * 100, 0), 100)}%` }]} />
              <View style={[styles.gaugeMarker, { left: `${Math.min(Math.max(((25 - 10) / 30) * 100, 0), 100)}%` }]} />
              <View style={[styles.gaugeMarker, { left: `${Math.min(Math.max(((30 - 10) / 30) * 100, 0), 100)}%` }]} />
            </View>
            <View style={styles.rangesRow}>
              {BMI_RANGES.map((r, i) => (
                <View key={i} style={styles.rangeItem}>
                  <View style={[styles.rangeDot, { backgroundColor: r.color }]} />
                  <Text style={[styles.rangeLabel, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>{r.label}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Stats cards */}
          <View style={styles.statsGrid}>
            {[
              { label: "Ideal Weight", value: result.healthy_weight_range, icon: "target" as const, color: "#10B981" },
              { label: "Calories (BMR)", value: `${result.bmr} kcal`, icon: "zap" as const, color: "#F59E0B" },
              { label: "Daily Calories (TDEE)", value: `${result.tdee} kcal`, icon: "activity" as const, color: "#8B5CF6" },
            ].map((stat, i) => (
              <View key={i} style={[styles.statCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={[styles.statIcon, { backgroundColor: stat.color + "15" }]}>
                  <Feather name={stat.icon} size={18} color={stat.color} />
                </View>
                <Text style={[styles.statValue, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>{stat.value}</Text>
                <Text style={[styles.statLabel, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>{stat.label}</Text>
              </View>
            ))}
          </View>

          <Text style={[styles.note, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
            BMR = Basal Metabolic Rate (calories at rest) · TDEE = Total Daily Energy Expenditure based on your activity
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
  form: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 12 },
  row: { flexDirection: "row", gap: 12 },
  label: { fontSize: 12, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 6, fontFamily: "Inter_500Medium" } as const,
  input: { borderWidth: 1, borderRadius: 12, padding: 12, fontSize: 16, fontFamily: "Inter_400Regular" } as const,
  genderRow: { flexDirection: "row", gap: 6 },
  genderBtn: { flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: "center", backgroundColor: "#00000010" },
  genderText: { fontSize: 13 },
  activityGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  activityBtn: { width: "47%", borderWidth: 1, borderRadius: 12, padding: 12 },
  activityLabel: { fontSize: 14 },
  activityDesc: { fontSize: 11, fontFamily: "Inter_400Regular" } as const,
  calcBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", height: 54, borderRadius: 14, gap: 10, marginTop: 16, marginBottom: 20 },
  calcBtnText: { color: "#fff", fontSize: 16 },
  resultSection: { gap: 14 },
  bmiCard: { borderRadius: 18, borderWidth: 1, padding: 18, gap: 16 },
  bmiGaugeRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  bmiValue: { fontSize: 48 },
  bmiLabel: { fontSize: 14 },
  categoryBadge: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 20 },
  categoryText: { fontSize: 16 },
  gauge: { height: 10, borderRadius: 5, overflow: "hidden", position: "relative" },
  gaugeBar: { position: "absolute", height: 10, borderRadius: 5 },
  gaugeMarker: { position: "absolute", width: 2, height: 10, backgroundColor: "#fff", opacity: 0.7 },
  rangesRow: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  rangeItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  rangeDot: { width: 8, height: 8, borderRadius: 4 },
  rangeLabel: { fontSize: 11 },
  statsGrid: { gap: 10 },
  statCard: { borderRadius: 16, borderWidth: 1, padding: 16, flexDirection: "row", alignItems: "center", gap: 14 },
  statIcon: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  statValue: { fontSize: 18, flex: 1 },
  statLabel: { fontSize: 12 },
  note: { fontSize: 12, lineHeight: 17, textAlign: "center" },
});
