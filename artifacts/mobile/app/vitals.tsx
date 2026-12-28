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
import { getVitals, addVitalRecord, deleteVitalRecord, type VitalRecord, type VitalType } from "@/services/storage";

interface VitalConfig {
  label: string; emoji: string; unit: string; placeholder: string; color: string;
  normal: string; min: number; max: number;
}

const VITAL_CONFIG: Record<VitalType, VitalConfig> = {
  bp:           { label: "Blood Pressure", emoji: "🫀", unit: "mmHg", placeholder: "120/80", color: "#EF4444", normal: "< 120/80", min: 0, max: 250 },
  sugar_fasting:{ label: "Sugar (Fasting)", emoji: "🩸", unit: "mg/dL", placeholder: "90", color: "#F59E0B", normal: "70–100", min: 40, max: 600 },
  sugar_pp:     { label: "Sugar (Post-meal)", emoji: "🍽️", unit: "mg/dL", placeholder: "130", color: "#F97316", normal: "< 140", min: 40, max: 600 },
  weight:       { label: "Weight", emoji: "⚖️", unit: "kg", placeholder: "70", color: "#8B5CF6", normal: "Varies", min: 1, max: 500 },
  heart_rate:   { label: "Heart Rate", emoji: "💓", unit: "bpm", placeholder: "72", color: "#EC4899", normal: "60–100", min: 20, max: 300 },
  temperature:  { label: "Temperature", emoji: "🌡️", unit: "°C", placeholder: "36.8", color: "#0EA5E9", normal: "36.1–37.2", min: 30, max: 45 },
  spo2:         { label: "SpO₂ / Oxygen", emoji: "🫁", unit: "%", placeholder: "98", color: "#10B981", normal: "95–100%", min: 50, max: 100 },
};

const VITAL_TYPES = Object.keys(VITAL_CONFIG) as VitalType[];

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function isNormal(type: VitalType, value: string): boolean | null {
  const v = parseFloat(value.split("/")[0]);
  if (isNaN(v)) return null;
  const ranges: Partial<Record<VitalType, [number, number]>> = {
    sugar_fasting: [70, 100], sugar_pp: [0, 140],
    heart_rate: [60, 100], temperature: [36.1, 37.2], spo2: [95, 100],
  };
  if (type === "bp") {
    const parts = value.split("/"); if (parts.length < 2) return null;
    const [sys, dia] = parts.map(Number);
    return sys < 130 && dia < 85;
  }
  const range = ranges[type];
  if (!range) return null;
  return v >= range[0] && v <= range[1];
}

export default function VitalsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [activeType, setActiveType] = useState<VitalType>("bp");
  const [vitals, setVitals] = useState<VitalRecord[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [value, setValue] = useState("");
  const [note, setNote] = useState("");
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const config = VITAL_CONFIG[activeType];

  const load = useCallback(async () => {
    const all = await getVitals();
    setVitals(all);
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = vitals.filter((v) => v.type === activeType).slice(0, 10);
  const maxVal = filtered.length > 0 ? Math.max(...filtered.map((v) => parseFloat(v.value.split("/")[0]) || 0), 1) : 1;

  const addRecord = async () => {
    if (!value.trim()) return;
    const record: VitalRecord = {
      id: Date.now().toString(),
      type: activeType,
      value: value.trim(),
      unit: config.unit,
      date: todayStr(),
      note: note.trim(),
      timestamp: Date.now(),
    };
    const updated = await addVitalRecord(record);
    setVitals(updated);
    setShowModal(false); setValue(""); setNote("");
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const deleteRecord = (id: string) => {
    Alert.alert("Delete Record", "Remove this reading?", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: async () => {
        const updated = await deleteVitalRecord(id);
        setVitals(updated);
      }},
    ]);
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 8, backgroundColor: colors.background, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>Health Vitals ❤️</Text>
        <TouchableOpacity onPress={() => setShowModal(true)} style={[styles.addBtn, { backgroundColor: config.color }]}>
          <Feather name="plus" size={18} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* Type tabs */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
        {VITAL_TYPES.map((type) => {
          const cfg = VITAL_CONFIG[type];
          const isActive = type === activeType;
          return (
            <TouchableOpacity key={type} onPress={() => setActiveType(type)}
              style={[styles.tab, isActive && { backgroundColor: cfg.color + "20", borderColor: cfg.color }]}>
              <Text style={styles.tabEmoji}>{cfg.emoji}</Text>
              <Text style={[styles.tabLabel, { color: isActive ? cfg.color : colors.mutedForeground, fontFamily: isActive ? "Inter_600SemiBold" : "Inter_400Regular" }]}>
                {cfg.label.split(" ")[0]}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
        {/* Current type info */}
        <View style={[styles.typeHeader, { backgroundColor: config.color + "12", borderColor: config.color + "30" }]}>
          <Text style={styles.typeEmoji}>{config.emoji}</Text>
          <View>
            <Text style={[styles.typeName, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>{config.label}</Text>
            <Text style={[styles.typeNormal, { color: config.color, fontFamily: "Inter_400Regular" }]}>Normal: {config.normal}</Text>
          </View>
          {filtered.length > 0 && (
            <View style={styles.latestBox}>
              <Text style={[styles.latestValue, { color: config.color, fontFamily: "Inter_700Bold" }]}>
                {filtered[0].value}
              </Text>
              <Text style={[styles.latestUnit, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>{config.unit}</Text>
            </View>
          )}
        </View>

        {/* Mini chart */}
        {filtered.length > 0 && (
          <View style={[styles.chartCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.chartTitle, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>Last {filtered.length} Readings</Text>
            <View style={styles.barChart}>
              {[...filtered].reverse().map((v, i) => {
                const numVal = parseFloat(v.value.split("/")[0]) || 0;
                const barPct = maxVal > 0 ? (numVal / maxVal) * 100 : 0;
                const normal = isNormal(activeType, v.value);
                const barColor = normal === true ? config.color : normal === false ? "#EF4444" : config.color;
                return (
                  <View key={i} style={styles.barCol}>
                    <Text style={[styles.barVal, { color: barColor, fontFamily: "Inter_500Medium" }]}>{v.value}</Text>
                    <View style={styles.barTrack}>
                      <View style={[styles.barFill, { height: `${Math.max(barPct, 5)}%`, backgroundColor: barColor }]} />
                    </View>
                    <Text style={[styles.barDate, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
                      {new Date(v.timestamp).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {/* Records list */}
        {filtered.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyEmoji}>{config.emoji}</Text>
            <Text style={[styles.emptyTitle, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>No {config.label} readings</Text>
            <TouchableOpacity onPress={() => setShowModal(true)} style={[styles.addRecordBtn, { backgroundColor: config.color }]}>
              <Feather name="plus" size={16} color="#fff" />
              <Text style={[styles.addRecordBtnText, { fontFamily: "Inter_600SemiBold" }]}>Add First Reading</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={[styles.recordsCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.recordsTitle, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>All Readings</Text>
            {filtered.map((v, i) => {
              const normal = isNormal(activeType, v.value);
              const statusColor = normal === true ? "#10B981" : normal === false ? "#EF4444" : colors.mutedForeground;
              return (
                <View key={i} style={[styles.recordRow, i > 0 && { borderTopWidth: 0.5, borderTopColor: colors.border }]}>
                  <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.recordValue, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>
                      {v.value} <Text style={[{ color: colors.mutedForeground, fontFamily: "Inter_400Regular", fontSize: 12 }]}>{v.unit}</Text>
                    </Text>
                    {v.note ? <Text style={[styles.recordNote, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>{v.note}</Text> : null}
                  </View>
                  <Text style={[styles.recordDate, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
                    {new Date(v.timestamp).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                  </Text>
                  <TouchableOpacity onPress={() => deleteRecord(v.id)} style={styles.deleteBtn}>
                    <Feather name="trash-2" size={14} color={colors.mutedForeground} />
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        )}

        <View style={{ height: insets.bottom + 32 }} />
      </ScrollView>

      {/* Add Modal */}
      <Modal visible={showModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: colors.card }]}>
            <Text style={[styles.modalTitle, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>
              Add {config.emoji} {config.label}
            </Text>
            <Text style={[styles.modalNormal, { color: config.color, fontFamily: "Inter_400Regular" }]}>Normal: {config.normal}</Text>
            <TextInput style={[styles.modalInput, { color: colors.foreground, backgroundColor: colors.secondary, borderColor: config.color, fontFamily: "Inter_700Bold" }]}
              placeholder={config.placeholder} placeholderTextColor={colors.mutedForeground}
              value={value} onChangeText={setValue} keyboardType="decimal-pad" autoFocus />
            <Text style={[styles.unitLabel, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>Unit: {config.unit}</Text>
            <TextInput style={[styles.noteInput, { color: colors.foreground, backgroundColor: colors.secondary, borderColor: colors.border, fontFamily: "Inter_400Regular" }]}
              placeholder="Add a note (optional)" placeholderTextColor={colors.mutedForeground}
              value={note} onChangeText={setNote} />
            <View style={styles.modalBtns}>
              <TouchableOpacity onPress={() => setShowModal(false)} style={[styles.cancelBtn, { borderColor: colors.border }]}>
                <Text style={[{ color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => void addRecord()} style={[styles.saveBtn, { backgroundColor: config.color }]}>
                <Text style={[{ color: "#fff", fontFamily: "Inter_600SemiBold" }]}>Save</Text>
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
  tabs: { paddingHorizontal: 16, paddingVertical: 10, gap: 8 },
  tab: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: "transparent" },
  tabEmoji: { fontSize: 16 },
  tabLabel: { fontSize: 12 },
  body: { padding: 16, gap: 14 },
  typeHeader: { flexDirection: "row", alignItems: "center", gap: 14, borderRadius: 16, borderWidth: 1, padding: 16 },
  typeEmoji: { fontSize: 36 },
  typeName: { fontSize: 16, marginBottom: 4 },
  typeNormal: { fontSize: 13 },
  latestBox: { marginLeft: "auto", alignItems: "flex-end" },
  latestValue: { fontSize: 28 },
  latestUnit: { fontSize: 12 },
  chartCard: { borderRadius: 16, borderWidth: 1, padding: 16 },
  chartTitle: { fontSize: 14, marginBottom: 12 },
  barChart: { flexDirection: "row", alignItems: "flex-end", height: 100, gap: 4 },
  barCol: { flex: 1, alignItems: "center", gap: 4, height: "100%" },
  barVal: { fontSize: 9, height: 14 },
  barTrack: { flex: 1, width: "100%", justifyContent: "flex-end" },
  barFill: { width: "100%", borderRadius: 3 },
  barDate: { fontSize: 9, height: 14 },
  empty: { alignItems: "center", paddingTop: 40, gap: 12 },
  emptyEmoji: { fontSize: 48 },
  emptyTitle: { fontSize: 17 },
  addRecordBtn: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 12 },
  addRecordBtnText: { color: "#fff", fontSize: 14 },
  recordsCard: { borderRadius: 16, borderWidth: 1 },
  recordsTitle: { fontSize: 15, padding: 16, paddingBottom: 12 },
  recordRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingVertical: 12 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  recordValue: { fontSize: 16 },
  recordNote: { fontSize: 12, marginTop: 2 },
  recordDate: { fontSize: 12 },
  deleteBtn: { padding: 6 },
  modalOverlay: { flex: 1, backgroundColor: "#00000066", justifyContent: "flex-end" },
  modalCard: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, gap: 12 },
  modalTitle: { fontSize: 20 },
  modalNormal: { fontSize: 13 },
  modalInput: { borderWidth: 2, borderRadius: 14, padding: 16, fontSize: 28, textAlign: "center" },
  unitLabel: { fontSize: 12, textAlign: "center" },
  noteInput: { borderWidth: 1, borderRadius: 12, padding: 12, fontSize: 14 },
  modalBtns: { flexDirection: "row", gap: 12, marginTop: 4 },
  cancelBtn: { flex: 1, height: 48, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  saveBtn: { flex: 1, height: 48, borderRadius: 12, alignItems: "center", justifyContent: "center" },
});
