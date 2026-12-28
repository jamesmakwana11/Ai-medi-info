import React, { useCallback, useEffect, useState } from "react";
import {
  Alert, Modal, Platform, ScrollView, StyleSheet,
  Text, TextInput, TouchableOpacity, View,
} from "react-native";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import {
  getTrackedMedicines, saveTrackedMedicines,
  getTodayDoses, saveDoseRecord,
  type TrackedMedicine, type DoseRecord,
} from "@/services/storage";

type Slot = "morning" | "afternoon" | "night";
const SLOTS: Slot[] = ["morning", "afternoon", "night"];
const SLOT_ICONS: Record<Slot, string> = { morning: "☀️", afternoon: "🌤️", night: "🌙" };
const SLOT_COLORS: Record<Slot, string> = { morning: "#F59E0B", afternoon: "#0EA5E9", night: "#8B5CF6" };

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function TrackerScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [medicines, setMedicines] = useState<TrackedMedicine[]>([]);
  const [doses, setDoses] = useState<DoseRecord[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [newMed, setNewMed] = useState("");
  const [newSchedule, setNewSchedule] = useState<Slot[]>(["morning"]);
  const today = todayKey();
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const load = useCallback(async () => {
    const [meds, todayDoses] = await Promise.all([
      getTrackedMedicines(),
      getTodayDoses(today),
    ]);
    setMedicines(meds);
    setDoses(todayDoses);
  }, [today]);

  useEffect(() => { load(); }, [load]);

  const isTaken = (medicine: string, slot: Slot) =>
    doses.some((d) => d.medicine === medicine && d.slot === slot && d.taken);

  const toggleDose = async (medicine: string, slot: Slot) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const record: DoseRecord = { date: today, medicine, slot, taken: !isTaken(medicine, slot) };
    await saveDoseRecord(record);
    await load();
  };

  const addMedicine = async () => {
    if (!newMed.trim()) { Alert.alert("Enter medicine name"); return; }
    if (newSchedule.length === 0) { Alert.alert("Select at least one time slot"); return; }
    const updated = [...medicines, { name: newMed.trim(), schedule: newSchedule }];
    await saveTrackedMedicines(updated);
    setMedicines(updated);
    setShowModal(false); setNewMed(""); setNewSchedule(["morning"]);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const removeMedicine = (name: string) => {
    Alert.alert("Remove", `Stop tracking ${name}?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: async () => {
        const updated = medicines.filter((m) => m.name !== name);
        await saveTrackedMedicines(updated);
        setMedicines(updated);
      }},
    ]);
  };

  const totalDoses = medicines.reduce((acc, m) => acc + m.schedule.length, 0);
  const takenDoses = doses.filter((d) => d.taken).length;
  const percent = totalDoses > 0 ? Math.round((takenDoses / totalDoses) * 100) : 0;

  const dateLabel = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 8, backgroundColor: colors.background, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>Dose Tracker</Text>
        <TouchableOpacity onPress={() => setShowModal(true)} style={[styles.addBtn, { backgroundColor: colors.primary }]}>
          <Feather name="plus" size={18} color="#fff" />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
        {/* Today's summary */}
        <View style={[styles.summaryCard, { backgroundColor: colors.primary + "12", borderColor: colors.primary + "25" }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.dateText, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>{dateLabel}</Text>
            <Text style={[styles.progressLabel, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>
              {takenDoses}/{totalDoses} doses taken
            </Text>
          </View>
          <View style={[styles.percentCircle, { borderColor: colors.primary }]}>
            <Text style={[styles.percentText, { color: colors.primary, fontFamily: "Inter_700Bold" }]}>{percent}%</Text>
          </View>
        </View>
        <View style={[styles.progressBar, { backgroundColor: colors.border }]}>
          <View style={[styles.progressFill, { width: `${percent}%`, backgroundColor: percent === 100 ? "#10B981" : colors.primary }]} />
        </View>

        {medicines.length === 0 ? (
          <View style={styles.empty}>
            <Feather name="check-square" size={48} color={colors.mutedForeground} />
            <Text style={[styles.emptyTitle, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>No medicines tracked</Text>
            <Text style={[styles.emptyDesc, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
              Add medicines to track your daily dose schedule
            </Text>
            <TouchableOpacity onPress={() => setShowModal(true)} style={[styles.emptyBtn, { backgroundColor: colors.primary }]}>
              <Feather name="plus" size={16} color="#fff" />
              <Text style={[styles.emptyBtnText]}>Add Medicine</Text>
            </TouchableOpacity>
          </View>
        ) : (
          medicines.map((med) => (
            <View key={med.name} style={[styles.medCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.medHeader}>
                <Text style={[styles.medName, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>{med.name}</Text>
                <TouchableOpacity onPress={() => removeMedicine(med.name)}>
                  <Feather name="x" size={16} color={colors.mutedForeground} />
                </TouchableOpacity>
              </View>
              <View style={styles.slotsRow}>
                {med.schedule.map((slot) => {
                  const taken = isTaken(med.name, slot);
                  const color = SLOT_COLORS[slot];
                  return (
                    <TouchableOpacity
                      key={slot}
                      onPress={() => void toggleDose(med.name, slot)}
                      style={[styles.slotBtn, { backgroundColor: taken ? color : color + "15", borderColor: taken ? color : color + "40" }]}
                    >
                      <Text style={styles.slotEmoji}>{SLOT_ICONS[slot]}</Text>
                      <Text style={[styles.slotLabel, { color: taken ? "#fff" : color, fontFamily: "Inter_500Medium" }]}>
                        {slot.charAt(0).toUpperCase() + slot.slice(1)}
                      </Text>
                      {taken && <Feather name="check" size={12} color="#fff" />}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          ))
        )}
        <View style={{ height: insets.bottom + 32 }} />
      </ScrollView>

      {/* Add modal */}
      <Modal visible={showModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: colors.card }]}>
            <Text style={[styles.modalTitle, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>Track Medicine</Text>
            <TextInput
              style={[styles.input, { color: colors.foreground, backgroundColor: colors.secondary, borderColor: colors.border, fontFamily: "Inter_400Regular" }]}
              placeholder="Medicine name" placeholderTextColor={colors.mutedForeground}
              value={newMed} onChangeText={setNewMed}
            />
            <Text style={[styles.scheduleLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>When to take</Text>
            <View style={styles.scheduleRow}>
              {SLOTS.map((slot) => {
                const selected = newSchedule.includes(slot);
                const color = SLOT_COLORS[slot];
                return (
                  <TouchableOpacity key={slot}
                    onPress={() => setNewSchedule((s) => selected ? s.filter((x) => x !== slot) : [...s, slot])}
                    style={[styles.scheduleBtn, { backgroundColor: selected ? color : color + "15", borderColor: selected ? color : color + "40" }]}>
                    <Text style={styles.scheduleEmoji}>{SLOT_ICONS[slot]}</Text>
                    <Text style={[styles.scheduleText, { color: selected ? "#fff" : color, fontFamily: "Inter_500Medium" }]}>
                      {slot.charAt(0).toUpperCase() + slot.slice(1)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <View style={styles.modalBtns}>
              <TouchableOpacity onPress={() => setShowModal(false)} style={[styles.cancelBtn, { borderColor: colors.border }]}>
                <Text style={[{ color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => void addMedicine()} style={[styles.saveBtn, { backgroundColor: colors.primary }]}>
                <Text style={[{ color: "#fff", fontFamily: "Inter_600SemiBold" }]}>Add</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 0.5, gap: 12 },
  backBtn: { padding: 6 },
  title: { flex: 1, fontSize: 20 },
  addBtn: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  body: { padding: 16, gap: 12 },
  summaryCard: { borderRadius: 18, borderWidth: 1, padding: 18, flexDirection: "row", alignItems: "center" },
  dateText: { fontSize: 13, marginBottom: 4 },
  progressLabel: { fontSize: 20 },
  percentCircle: { width: 60, height: 60, borderRadius: 30, borderWidth: 3, alignItems: "center", justifyContent: "center" },
  percentText: { fontSize: 16 },
  progressBar: { height: 6, borderRadius: 3, overflow: "hidden" },
  progressFill: { height: 6, borderRadius: 3 },
  empty: { alignItems: "center", paddingTop: 48, gap: 12 },
  emptyTitle: { fontSize: 18 },
  emptyDesc: { fontSize: 14, textAlign: "center", lineHeight: 20 },
  emptyBtn: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 12 },
  emptyBtnText: { color: "#fff", fontSize: 15, fontFamily: "Inter_600SemiBold" } as const,
  medCard: { borderRadius: 16, borderWidth: 1, padding: 14 },
  medHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  medName: { fontSize: 16 },
  slotsRow: { flexDirection: "row", gap: 8 },
  slotBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, paddingVertical: 10, borderRadius: 12, borderWidth: 1 },
  slotEmoji: { fontSize: 14 },
  slotLabel: { fontSize: 12 },
  modalOverlay: { flex: 1, backgroundColor: "#00000066", justifyContent: "flex-end" },
  modalCard: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, gap: 14 },
  modalTitle: { fontSize: 20 },
  input: { borderWidth: 1, borderRadius: 12, padding: 12, fontSize: 15 },
  scheduleLabel: { fontSize: 13, textTransform: "uppercase", letterSpacing: 0.5 },
  scheduleRow: { flexDirection: "row", gap: 10 },
  scheduleBtn: { flex: 1, flexDirection: "column", alignItems: "center", paddingVertical: 12, borderRadius: 14, borderWidth: 1, gap: 4 },
  scheduleEmoji: { fontSize: 20 },
  scheduleText: { fontSize: 12 },
  modalBtns: { flexDirection: "row", gap: 12 },
  cancelBtn: { flex: 1, height: 48, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  saveBtn: { flex: 1, height: 48, borderRadius: 12, alignItems: "center", justifyContent: "center" },
});
