import { getApiBaseUrl } from "../services/apiConfig";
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

interface PillMatch { name: string; generic_name: string; strength: string; manufacturer: string; use: string; confidence: "high" | "medium" | "low"; }
interface PillResult { matches: PillMatch[]; tips: string; warning: string; disclaimer: string; error?: string; }

const COLORS = [
  { label: "White", value: "white", hex: "#F5F5F5" },
  { label: "Yellow", value: "yellow", hex: "#FCD34D" },
  { label: "Pink", value: "pink", hex: "#F9A8D4" },
  { label: "Orange", value: "orange", hex: "#FB923C" },
  { label: "Red", value: "red", hex: "#F87171" },
  { label: "Blue", value: "blue", hex: "#60A5FA" },
  { label: "Green", value: "green", hex: "#34D399" },
  { label: "Purple", value: "purple", hex: "#A78BFA" },
  { label: "Brown", value: "brown", hex: "#92400E" },
  { label: "Gray", value: "gray", hex: "#9CA3AF" },
  { label: "Black", value: "black", hex: "#1F2937" },
];

const SHAPES = ["Round", "Oval", "Capsule", "Square", "Triangle", "Diamond", "Rectangle", "Other"];
const SIZES = ["Very Small (< 5mm)", "Small (5-8mm)", "Medium (8-12mm)", "Large (12-15mm)", "Very Large (>15mm)"];
const CONF_COLOR = { high: "#10B981", medium: "#F59E0B", low: "#EF4444" };


export default function PillIdScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [color, setColor] = useState("");
  const [shape, setShape] = useState("");
  const [markings, setMarkings] = useState("");
  const [size, setSize] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<PillResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const identify = async () => {
    if (!color && !shape && !markings) return;
    setLoading(true); setError(null); setResult(null);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const res = await fetch(`${getApiBaseUrl()}/api/medicine/pill-id`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ color, shape, markings, size }),
      });
      const data = await res.json() as PillResult;
      if (data.error) setError(data.error); else setResult(data);
    } catch { setError("Identification failed. Try again."); }
    finally { setLoading(false); }
  };

  return (
    <ScrollView style={[styles.root, { backgroundColor: colors.background }]} contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
      <View style={{ height: topPad + 8 }} />
      <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
        <Feather name="arrow-left" size={22} color={colors.foreground} />
      </TouchableOpacity>
      <Text style={[styles.title, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>Pill Identifier 🔍</Text>
      <Text style={[styles.subtitle, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
        Identify a pill by its color, shape, and markings
      </Text>

      <View style={[styles.form, { backgroundColor: colors.card, borderColor: colors.border }]}>
        {/* Color */}
        <Text style={[styles.label, { color: colors.mutedForeground }]}>Color</Text>
        <View style={styles.colorGrid}>
          {COLORS.map((c) => (
            <TouchableOpacity key={c.value} onPress={() => setColor(c.value === color ? "" : c.value)}
              style={[styles.colorBtn, { backgroundColor: c.hex }, color === c.value && styles.colorBtnSelected]}>
              {color === c.value && <Feather name="check" size={14} color={c.value === "white" ? "#333" : "#fff"} />}
            </TouchableOpacity>
          ))}
        </View>
        {color && <Text style={[styles.selectedLabel, { color: colors.primary, fontFamily: "Inter_500Medium" }]}>
          {COLORS.find((c) => c.value === color)?.label} selected
        </Text>}

        {/* Shape */}
        <Text style={[styles.label, { color: colors.mutedForeground, marginTop: 12 }]}>Shape</Text>
        <View style={styles.shapeGrid}>
          {SHAPES.map((s) => (
            <TouchableOpacity key={s} onPress={() => setShape(s === shape ? "" : s)}
              style={[styles.shapeBtn, { backgroundColor: shape === s ? colors.primary : colors.secondary, borderColor: colors.border }]}>
              <Text style={[styles.shapeBtnText, { color: shape === s ? "#fff" : colors.foreground, fontFamily: "Inter_500Medium" }]}>{s}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Markings */}
        <Text style={[styles.label, { color: colors.mutedForeground, marginTop: 12 }]}>Markings / Imprint (optional)</Text>
        <TextInput style={[styles.input, { color: colors.foreground, backgroundColor: colors.secondary, borderColor: colors.border, fontFamily: "Inter_400Regular" }]}
          placeholder="e.g. 500, M500, IG234, or None" placeholderTextColor={colors.mutedForeground}
          value={markings} onChangeText={setMarkings} autoCapitalize="characters" />

        {/* Size */}
        <Text style={[styles.label, { color: colors.mutedForeground, marginTop: 12 }]}>Size (optional)</Text>
        <View style={styles.sizeGrid}>
          {SIZES.map((s) => (
            <TouchableOpacity key={s} onPress={() => setSize(s === size ? "" : s)}
              style={[styles.sizeBtn, { backgroundColor: size === s ? colors.primary + "20" : colors.secondary, borderColor: size === s ? colors.primary : colors.border }]}>
              <Text style={[styles.sizeBtnText, { color: size === s ? colors.primary : colors.foreground, fontFamily: "Inter_400Regular" }]}>{s}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {error && (
        <View style={[styles.errorCard, { borderColor: "#EF444440" }]}>
          <Feather name="alert-circle" size={16} color="#EF4444" />
          <Text style={[{ color: "#EF4444", fontSize: 14, fontFamily: "Inter_400Regular" }]}>{error}</Text>
        </View>
      )}

      <TouchableOpacity onPress={() => void identify()} disabled={loading || (!color && !shape && !markings)}
        style={[styles.idBtn, { backgroundColor: (color || shape || markings) && !loading ? "#8B5CF6" : colors.muted }]}>
        {loading ? <ActivityIndicator color="#fff" /> : <Feather name="search" size={18} color="#fff" />}
        <Text style={[styles.idBtnText, { fontFamily: "Inter_600SemiBold" }]}>{loading ? "Identifying…" : "Identify Pill"}</Text>
      </TouchableOpacity>

      {result && (
        <View style={styles.resultSection}>
          {result.matches.length === 0 ? (
            <View style={[styles.noMatch, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Feather name="x-circle" size={32} color={colors.mutedForeground} />
              <Text style={[styles.noMatchText, { color: colors.foreground, fontFamily: "Inter_500Medium" }]}>
                No matches found. Try adding more details.
              </Text>
              {result.tips && <Text style={[styles.tipsText, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>{result.tips}</Text>}
            </View>
          ) : (
            result.matches.map((m, i) => {
              const cc = CONF_COLOR[m.confidence];
              return (
                <View key={i} style={[styles.matchCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <View style={styles.matchHeader}>
                    <Text style={[styles.matchName, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>{m.name}</Text>
                    <View style={[styles.confBadge, { backgroundColor: cc + "20" }]}>
                      <Text style={[styles.confText, { color: cc, fontFamily: "Inter_600SemiBold" }]}>
                        {m.confidence} confidence
                      </Text>
                    </View>
                  </View>
                  {[
                    { label: "Generic", value: m.generic_name },
                    { label: "Strength", value: m.strength },
                    { label: "Manufacturer", value: m.manufacturer },
                    { label: "Used for", value: m.use },
                  ].filter((r) => r.value).map((row, j) => (
                    <View key={j} style={[styles.infoRow, { borderTopColor: colors.border }]}>
                      <Text style={[styles.infoLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>{row.label}</Text>
                      <Text style={[styles.infoValue, { color: colors.foreground, fontFamily: "Inter_400Regular" }]}>{row.value}</Text>
                    </View>
                  ))}
                </View>
              );
            })
          )}

          <View style={[styles.warningCard, { backgroundColor: "#F59E0B10", borderColor: "#F59E0B30" }]}>
            <Feather name="alert-triangle" size={16} color="#F59E0B" />
            <Text style={[styles.warningText, { color: colors.foreground, fontFamily: "Inter_400Regular" }]}>{result.warning ?? result.disclaimer}</Text>
          </View>
        </View>
      )}

      <View style={{ height: insets.bottom + 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 }, body: { paddingHorizontal: 20 },
  backBtn: { padding: 6, marginBottom: 12 },
  title: { fontSize: 26, marginBottom: 6 },
  subtitle: { fontSize: 14, lineHeight: 20, marginBottom: 20 },
  form: { borderRadius: 18, borderWidth: 1, padding: 16, marginBottom: 16 },
  label: { fontSize: 12, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 10, fontFamily: "Inter_500Medium" } as const,
  colorGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  colorBtn: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "transparent" },
  colorBtnSelected: { borderColor: "#6C63FF", borderWidth: 3 },
  selectedLabel: { fontSize: 12, marginTop: 6 },
  shapeGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  shapeBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
  shapeBtnText: { fontSize: 13 },
  input: { borderWidth: 1, borderRadius: 12, padding: 12, fontSize: 15 },
  sizeGrid: { gap: 6 },
  sizeBtn: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10, borderWidth: 1 },
  sizeBtnText: { fontSize: 13 },
  errorCard: { flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 12, borderWidth: 1, padding: 14, marginBottom: 16 },
  idBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", height: 54, borderRadius: 14, gap: 10, marginBottom: 20 },
  idBtnText: { color: "#fff", fontSize: 16 },
  resultSection: { gap: 14 },
  noMatch: { borderRadius: 16, borderWidth: 1, padding: 24, alignItems: "center", gap: 12 },
  noMatchText: { fontSize: 15, textAlign: "center" },
  tipsText: { fontSize: 13, textAlign: "center", lineHeight: 18 },
  matchCard: { borderRadius: 16, borderWidth: 1, padding: 16 },
  matchHeader: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 12, gap: 10 },
  matchName: { fontSize: 18, flex: 1 },
  confBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  confText: { fontSize: 12 },
  infoRow: { flexDirection: "row", justifyContent: "space-between", paddingTop: 10, borderTopWidth: 0.5 },
  infoLabel: { fontSize: 13 },
  infoValue: { fontSize: 13, flex: 1, textAlign: "right", paddingLeft: 16 },
  warningCard: { flexDirection: "row", alignItems: "flex-start", gap: 10, borderRadius: 14, borderWidth: 1, padding: 14 },
  warningText: { fontSize: 13, lineHeight: 19, flex: 1 },
});
