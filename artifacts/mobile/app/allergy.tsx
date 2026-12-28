import React, { useEffect, useState } from "react";
import {
  Platform, ScrollView, StyleSheet, Text,
  TextInput, TouchableOpacity, View,
} from "react-native";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { getAllergies, addAllergy, removeAllergy } from "@/services/storage";

const COMMON_ALLERGENS = [
  "Penicillin", "Aspirin", "Ibuprofen", "Sulfa drugs",
  "Codeine", "Morphine", "Latex", "Tetracycline",
];

export default function AllergyScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [allergies, setAllergies] = useState<string[]>([]);
  const [input, setInput] = useState("");
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  useEffect(() => { getAllergies().then(setAllergies); }, []);

  const handleAdd = async (name: string) => {
    if (!name.trim()) return;
    const updated = await addAllergy(name.trim());
    setAllergies(updated);
    setInput("");
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const handleRemove = async (allergen: string) => {
    const updated = await removeAllergy(allergen);
    setAllergies(updated);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 8, backgroundColor: colors.background, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>Allergy Guard ⚠️</Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
        {/* Info banner */}
        <View style={[styles.infoBanner, { backgroundColor: "#F59E0B15", borderColor: "#F59E0B30" }]}>
          <Feather name="shield" size={18} color="#F59E0B" />
          <Text style={[styles.infoText, { color: colors.foreground, fontFamily: "Inter_400Regular" }]}>
            Allergies saved here will show a warning when you search medicines containing these ingredients
          </Text>
        </View>

        {/* Add allergen */}
        <View style={styles.addRow}>
          <TextInput
            style={[styles.input, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border, fontFamily: "Inter_400Regular" }]}
            placeholder="Add allergen (e.g. Penicillin, Aspirin)"
            placeholderTextColor={colors.mutedForeground}
            value={input}
            onChangeText={setInput}
            onSubmitEditing={() => void handleAdd(input)}
            returnKeyType="done"
          />
          <TouchableOpacity onPress={() => void handleAdd(input)} style={[styles.addBtn, { backgroundColor: "#F59E0B" }]}>
            <Feather name="plus" size={18} color="#fff" />
          </TouchableOpacity>
        </View>

        {/* Saved allergies */}
        {allergies.length > 0 && (
          <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>
              Your Allergies ({allergies.length})
            </Text>
            {allergies.map((allergen, i) => (
              <View key={i} style={[styles.allergyRow, { borderTopColor: colors.border }]}>
                <View style={[styles.allergyIcon, { backgroundColor: "#EF444415" }]}>
                  <Feather name="alert-triangle" size={14} color="#EF4444" />
                </View>
                <Text style={[styles.allergyName, { color: colors.foreground, fontFamily: "Inter_500Medium" }]}>
                  {allergen}
                </Text>
                <TouchableOpacity onPress={() => void handleRemove(allergen)} style={styles.removeBtn}>
                  <Feather name="x" size={16} color={colors.mutedForeground} />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        {allergies.length === 0 && (
          <View style={styles.empty}>
            <Feather name="shield-off" size={44} color={colors.mutedForeground} />
            <Text style={[styles.emptyTitle, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>No allergies saved</Text>
            <Text style={[styles.emptyDesc, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
              Add your drug allergies for safety warnings
            </Text>
          </View>
        )}

        {/* Common allergens */}
        <Text style={[styles.commonLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>
          Common Drug Allergens — tap to add
        </Text>
        <View style={styles.chipGrid}>
          {COMMON_ALLERGENS.filter((a) => !allergies.map((x) => x.toLowerCase()).includes(a.toLowerCase())).map((a, i) => (
            <TouchableOpacity key={i} onPress={() => void handleAdd(a)}
              style={[styles.chip, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
              <Feather name="plus" size={12} color={colors.mutedForeground} />
              <Text style={[styles.chipText, { color: colors.foreground, fontFamily: "Inter_400Regular" }]}>{a}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={{ height: insets.bottom + 32 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 0.5, gap: 12 },
  backBtn: { padding: 6 },
  title: { flex: 1, fontSize: 20 },
  body: { padding: 16, gap: 16 },
  infoBanner: { flexDirection: "row", alignItems: "flex-start", gap: 10, borderRadius: 14, borderWidth: 1, padding: 14 },
  infoText: { fontSize: 13, lineHeight: 19, flex: 1 },
  addRow: { flexDirection: "row", gap: 10 },
  input: { flex: 1, borderWidth: 1, borderRadius: 14, padding: 13, fontSize: 15 },
  addBtn: { width: 50, height: 50, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  section: { borderRadius: 16, borderWidth: 1 },
  sectionTitle: { fontSize: 15, padding: 16, paddingBottom: 12 },
  allergyRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 0.5 },
  allergyIcon: { width: 30, height: 30, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  allergyName: { flex: 1, fontSize: 15 },
  removeBtn: { padding: 6 },
  empty: { alignItems: "center", paddingVertical: 32, gap: 10 },
  emptyTitle: { fontSize: 17 },
  emptyDesc: { fontSize: 13, textAlign: "center" },
  commonLabel: { fontSize: 12, textTransform: "uppercase", letterSpacing: 0.5 },
  chipGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
  chipText: { fontSize: 13 },
});
