import React, { useCallback, useEffect, useState } from "react";
import {
  Alert, Modal, Platform, ScrollView, StyleSheet,
  Text, TextInput, TouchableOpacity, View,
} from "react-native";
import { router } from "expo-router";
import * as Notifications from "expo-notifications";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { getReminders, saveReminder, deleteReminder, type MedicineReminder } from "@/services/storage";

const HOUR_OPTIONS = Array.from({ length: 24 }, (_, i) => i);
const MINUTE_OPTIONS = [0, 15, 30, 45];

function formatTime(hour: number, minute: number): string {
  const period = hour < 12 ? "AM" : "PM";
  const h = hour % 12 || 12;
  const m = String(minute).padStart(2, "0");
  return `${h}:${m} ${period}`;
}

function slotColor(hour: number): string {
  if (hour >= 5 && hour < 12) return "#F59E0B";
  if (hour >= 12 && hour < 17) return "#0EA5E9";
  if (hour >= 17 && hour < 21) return "#8B5CF6";
  return "#1E293B";
}

function slotEmoji(hour: number): string {
  if (hour >= 5 && hour < 12) return "☀️";
  if (hour >= 12 && hour < 17) return "🌤️";
  if (hour >= 17 && hour < 21) return "🌆";
  return "🌙";
}

async function scheduleNotification(medicine: string, hour: number, minute: number): Promise<string> {
  return await Notifications.scheduleNotificationAsync({
    content: {
      title: "💊 Medicine Reminder",
      body: `Time to take ${medicine}`,
      sound: true,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
      ...(Platform.OS === "android" ? { channelId: "medicine-reminders" } : null),
    },
  });
}

export default function RemindersScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [reminders, setReminders] = useState<MedicineReminder[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [medicine, setMedicine] = useState("");
  const [hour, setHour] = useState(8);
  const [minute, setMinute] = useState(0);
  const [permGranted, setPermGranted] = useState<boolean | null>(null);
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const load = useCallback(async () => { setReminders(await getReminders()); }, []);
  useEffect(() => { load(); }, [load]);

  const requestPermission = async (): Promise<boolean> => {
    if (Platform.OS === "web") { setPermGranted(false); return false; }
    const result = (await Notifications.requestPermissionsAsync()) as unknown as {
      granted?: boolean;
      status?: string;
    };
    const granted = result.granted === true || result.status === "granted";
    setPermGranted(granted);
    return granted;
  };

  const openAdd = async () => {
    const ok = await requestPermission();
    if (!ok) {
      Alert.alert("Permission Required", "Please allow notifications to set medicine reminders.");
      return;
    }
    setShowModal(true);
  };

  const addReminder = async () => {
    if (!medicine.trim()) { Alert.alert("Enter medicine name"); return; }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const notifId = await scheduleNotification(medicine.trim(), hour, minute);
      const reminder: MedicineReminder = {
        id: Date.now().toString(),
        medicine: medicine.trim(),
        label: formatTime(hour, minute),
        hour, minute,
        notificationId: notifId,
        days: "Daily",
      };
      const updated = await saveReminder(reminder);
      setReminders(updated);
      setShowModal(false); setMedicine("");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      Alert.alert("Error", "Could not schedule reminder: " + (e instanceof Error ? e.message : String(e)));
    }
  };

  const removeReminder = (reminder: MedicineReminder) => {
    Alert.alert("Remove Reminder", `Stop daily reminder for ${reminder.medicine}?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: async () => {
        try { await Notifications.cancelScheduledNotificationAsync(reminder.notificationId); } catch { /* ignore */ }
        const updated = await deleteReminder(reminder.id);
        setReminders(updated);
      }},
    ]);
  };

  const QUICK_TIMES = [
    { label: "Morning 8 AM", hour: 8, minute: 0 },
    { label: "Afternoon 2 PM", hour: 14, minute: 0 },
    { label: "Evening 6 PM", hour: 18, minute: 0 },
    { label: "Night 10 PM", hour: 22, minute: 0 },
    { label: "With Lunch 1 PM", hour: 13, minute: 0 },
    { label: "Before Bed 9 PM", hour: 21, minute: 0 },
  ];

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 8, backgroundColor: colors.background, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>Medicine Reminders 🔔</Text>
        <TouchableOpacity onPress={() => void openAdd()} style={[styles.addBtn, { backgroundColor: colors.primary }]}>
          <Feather name="plus" size={18} color="#fff" />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
        {Platform.OS === "web" && (
          <View style={[styles.infoBanner, { backgroundColor: "#F59E0B15", borderColor: "#F59E0B30" }]}>
            <Feather name="smartphone" size={16} color="#F59E0B" />
            <Text style={[styles.infoText, { color: colors.foreground, fontFamily: "Inter_400Regular" }]}>
              Push notifications work on iOS and Android. Use the Expo Go app on your phone for best experience.
            </Text>
          </View>
        )}

        {reminders.length === 0 ? (
          <View style={styles.empty}>
            <Feather name="bell-off" size={48} color={colors.mutedForeground} />
            <Text style={[styles.emptyTitle, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>No reminders set</Text>
            <Text style={[styles.emptyDesc, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
              Set daily reminders so you never miss a medicine
            </Text>
            <TouchableOpacity onPress={() => void openAdd()} style={[styles.addFirstBtn, { backgroundColor: colors.primary }]}>
              <Feather name="plus" size={16} color="#fff" />
              <Text style={[styles.addFirstBtnText]}>Add First Reminder</Text>
            </TouchableOpacity>
          </View>
        ) : (
          reminders.map((r) => {
            const sc = slotColor(r.hour);
            return (
              <View key={r.id} style={[styles.reminderCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={[styles.timeBlock, { backgroundColor: sc + "15" }]}>
                  <Text style={styles.timeEmoji}>{slotEmoji(r.hour)}</Text>
                  <Text style={[styles.timeText, { color: sc, fontFamily: "Inter_700Bold" }]}>{r.label}</Text>
                  <Text style={[styles.daysText, { color: sc, fontFamily: "Inter_400Regular" }]}>{r.days}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.medName, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>{r.medicine}</Text>
                  <View style={[styles.activeBadge, { backgroundColor: "#10B98120" }]}>
                    <View style={[styles.activeDot, { backgroundColor: "#10B981" }]} />
                    <Text style={[styles.activeText, { color: "#10B981", fontFamily: "Inter_500Medium" }]}>Active</Text>
                  </View>
                </View>
                <TouchableOpacity onPress={() => removeReminder(r)} style={styles.deleteBtn}>
                  <Feather name="trash-2" size={18} color={colors.mutedForeground} />
                </TouchableOpacity>
              </View>
            );
          })
        )}

        <View style={{ height: insets.bottom + 32 }} />
      </ScrollView>

      {/* Add Reminder Modal */}
      <Modal visible={showModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: colors.card }]}>
            <Text style={[styles.modalTitle, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>🔔 Add Reminder</Text>
            <TextInput style={[styles.modalInput, { color: colors.foreground, backgroundColor: colors.secondary, borderColor: colors.border, fontFamily: "Inter_400Regular" }]}
              placeholder="Medicine name" placeholderTextColor={colors.mutedForeground}
              value={medicine} onChangeText={setMedicine} />

            <Text style={[styles.sectionLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>Quick Select Time</Text>
            <View style={styles.quickGrid}>
              {QUICK_TIMES.map((qt) => (
                <TouchableOpacity key={qt.label} onPress={() => { setHour(qt.hour); setMinute(qt.minute); }}
                  style={[styles.quickChip, hour === qt.hour && minute === qt.minute && { backgroundColor: colors.primary }]}>
                  <Text style={[styles.quickChipText, { color: hour === qt.hour && minute === qt.minute ? "#fff" : colors.foreground, fontFamily: "Inter_400Regular" }]}>
                    {qt.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={[styles.sectionLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>Hour</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.timeRow}>
              {HOUR_OPTIONS.map((h) => (
                <TouchableOpacity key={h} onPress={() => setHour(h)}
                  style={[styles.timeChip, hour === h && { backgroundColor: colors.primary }]}>
                  <Text style={[styles.timeChipText, { color: hour === h ? "#fff" : colors.foreground, fontFamily: "Inter_500Medium" }]}>
                    {String(h).padStart(2, "0")}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <Text style={[styles.sectionLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>Minute</Text>
            <View style={styles.minuteRow}>
              {MINUTE_OPTIONS.map((m) => (
                <TouchableOpacity key={m} onPress={() => setMinute(m)}
                  style={[styles.timeChip, minute === m && { backgroundColor: colors.primary }]}>
                  <Text style={[styles.timeChipText, { color: minute === m ? "#fff" : colors.foreground, fontFamily: "Inter_500Medium" }]}>
                    :{String(m).padStart(2, "0")}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={[styles.selectedTime, { backgroundColor: colors.primary + "15" }]}>
              <Feather name="bell" size={16} color={colors.primary} />
              <Text style={[styles.selectedTimeText, { color: colors.primary, fontFamily: "Inter_700Bold" }]}>
                Daily at {formatTime(hour, minute)}
              </Text>
            </View>

            <View style={styles.modalBtns}>
              <TouchableOpacity onPress={() => setShowModal(false)} style={[styles.cancelBtn, { borderColor: colors.border }]}>
                <Text style={[{ color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => void addReminder()} style={[styles.saveBtn, { backgroundColor: colors.primary }]}>
                <Feather name="bell" size={16} color="#fff" />
                <Text style={[{ color: "#fff", fontFamily: "Inter_600SemiBold" }]}>Set Reminder</Text>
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
  infoBanner: { flexDirection: "row", alignItems: "flex-start", gap: 10, borderRadius: 12, borderWidth: 1, padding: 14 },
  infoText: { fontSize: 13, lineHeight: 19, flex: 1 },
  empty: { alignItems: "center", paddingTop: 60, gap: 12 },
  emptyTitle: { fontSize: 18 },
  emptyDesc: { fontSize: 14, textAlign: "center", lineHeight: 20 },
  addFirstBtn: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 12 },
  addFirstBtnText: { color: "#fff", fontSize: 15, fontFamily: "Inter_600SemiBold" } as const,
  reminderCard: { flexDirection: "row", alignItems: "center", gap: 14, borderRadius: 16, borderWidth: 1, padding: 14 },
  timeBlock: { width: 80, alignItems: "center", paddingVertical: 10, borderRadius: 12 },
  timeEmoji: { fontSize: 20, marginBottom: 4 },
  timeText: { fontSize: 14 },
  daysText: { fontSize: 11, marginTop: 2 },
  medName: { fontSize: 16, marginBottom: 8 },
  activeBadge: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, alignSelf: "flex-start" },
  activeDot: { width: 6, height: 6, borderRadius: 3 },
  activeText: { fontSize: 12 },
  deleteBtn: { padding: 8 },
  modalOverlay: { flex: 1, backgroundColor: "#00000066", justifyContent: "flex-end" },
  modalCard: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, gap: 12 },
  modalTitle: { fontSize: 20 },
  modalInput: { borderWidth: 1, borderRadius: 12, padding: 12, fontSize: 15 },
  sectionLabel: { fontSize: 12, textTransform: "uppercase", letterSpacing: 0.5 },
  quickGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  quickChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, backgroundColor: "#00000010" },
  quickChipText: { fontSize: 12 },
  timeRow: { gap: 6, paddingVertical: 4 },
  timeChip: { width: 44, height: 40, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: "#00000010" },
  timeChipText: { fontSize: 13 },
  minuteRow: { flexDirection: "row", gap: 10 },
  selectedTime: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: 12 },
  selectedTimeText: { fontSize: 16 },
  modalBtns: { flexDirection: "row", gap: 12, marginTop: 4 },
  cancelBtn: { flex: 1, height: 48, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  saveBtn: { flex: 1, height: 48, borderRadius: 12, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
});
