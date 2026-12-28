import React, { useCallback, useEffect, useState } from "react";
import {
  Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { getTrackedMedicines, getTodayDoses, type TrackedMedicine, type DoseRecord } from "@/services/storage";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const SLOTS = ["morning", "afternoon", "night"] as const;
const SLOT_EMOJI: Record<string, string> = { morning: "☀️", afternoon: "🌤️", night: "🌙" };

function dateStr(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function getWeekDates(offset: number): Date[] {
  const today = new Date();
  const dayOfWeek = today.getDay();
  const monday = new Date(today);
  monday.setDate(today.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1) + offset * 7);
  return Array.from({ length: 7 }, (_, i) => { const d = new Date(monday); d.setDate(monday.getDate() + i); return d; });
}

export default function ScheduleScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [weekOffset, setWeekOffset] = useState(0);
  const [medicines, setMedicines] = useState<TrackedMedicine[]>([]);
  const [dosesByDate, setDosesByDate] = useState<Record<string, DoseRecord[]>>({});
  const [selectedDay, setSelectedDay] = useState<string>(dateStr(new Date()));
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const weekDates = getWeekDates(weekOffset);
  const today = dateStr(new Date());

  const load = useCallback(async () => {
    const meds = await getTrackedMedicines();
    setMedicines(meds);
    const results: Record<string, DoseRecord[]> = {};
    await Promise.all(weekDates.map(async (d) => {
      const key = dateStr(d);
      results[key] = await getTodayDoses(key);
    }));
    setDosesByDate(results);
  }, [weekOffset]);

  useEffect(() => { load(); }, [load]);

  const weekLabel = (() => {
    const first = weekDates[0], last = weekDates[6];
    const opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" };
    return `${first.toLocaleDateString("en-IN", opts)} – ${last.toLocaleDateString("en-IN", opts)}`;
  })();

  const getDayStats = (date: Date) => {
    const key = dateStr(date);
    const doses = dosesByDate[key] ?? [];
    const total = medicines.reduce((acc, m) => acc + m.schedule.length, 0);
    const taken = doses.filter((d) => d.taken).length;
    return { total, taken, pct: total > 0 ? Math.round((taken / total) * 100) : -1 };
  };

  const selectedDoses = dosesByDate[selectedDay] ?? [];

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 8, backgroundColor: colors.background, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>Medicine Schedule 📅</Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
        {/* Week navigator */}
        <View style={[styles.weekNav, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <TouchableOpacity onPress={() => setWeekOffset((o) => o - 1)} style={styles.navBtn}>
            <Feather name="chevron-left" size={20} color={colors.foreground} />
          </TouchableOpacity>
          <Text style={[styles.weekLabel, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>{weekLabel}</Text>
          <TouchableOpacity onPress={() => setWeekOffset((o) => Math.min(o + 1, 0))} style={styles.navBtn}
            disabled={weekOffset >= 0}>
            <Feather name="chevron-right" size={20} color={weekOffset >= 0 ? colors.muted : colors.foreground} />
          </TouchableOpacity>
        </View>

        {/* Day selector */}
        <View style={styles.daysRow}>
          {weekDates.map((date) => {
            const key = dateStr(date);
            const isToday = key === today;
            const isSelected = key === selectedDay;
            const stats = getDayStats(date);
            const dotColor = stats.pct === 100 ? "#10B981" : stats.pct > 0 ? "#F59E0B" : stats.pct === 0 && stats.total > 0 ? "#EF4444" : colors.muted;

            return (
              <TouchableOpacity key={key} onPress={() => setSelectedDay(key)}
                style={[styles.dayBtn, isSelected && { backgroundColor: colors.primary }]}>
                <Text style={[styles.dayLabel, { color: isSelected ? "#fff" : colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>
                  {DAYS[date.getDay()]}
                </Text>
                <Text style={[styles.dayNum, { color: isSelected ? "#fff" : isToday ? colors.primary : colors.foreground, fontFamily: isToday ? "Inter_700Bold" : "Inter_400Regular" }]}>
                  {date.getDate()}
                </Text>
                {stats.total > 0 && (
                  <View style={[styles.dayDot, { backgroundColor: isSelected ? "#ffffff60" : dotColor }]} />
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Selected day detail */}
        <View style={[styles.dayDetail, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.dayDetailHeader}>
            <Text style={[styles.dayDetailTitle, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>
              {new Date(selectedDay + "T12:00:00").toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}
            </Text>
            {selectedDay === today && (
              <View style={[styles.todayTag, { backgroundColor: colors.primary + "20" }]}>
                <Text style={[styles.todayText, { color: colors.primary, fontFamily: "Inter_600SemiBold" }]}>Today</Text>
              </View>
            )}
          </View>

          {medicines.length === 0 ? (
            <View style={styles.empty}>
              <Text style={[styles.emptyText, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
                No medicines tracked. Add medicines in the Dose Tracker.
              </Text>
              <TouchableOpacity onPress={() => router.push("/tracker")} style={[styles.trackerBtn, { borderColor: colors.primary }]}>
                <Text style={[{ color: colors.primary, fontFamily: "Inter_500Medium", fontSize: 14 }]}>Open Dose Tracker →</Text>
              </TouchableOpacity>
            </View>
          ) : (
            SLOTS.map((slot) => {
              const medsForSlot = medicines.filter((m) => m.schedule.includes(slot));
              if (medsForSlot.length === 0) return null;
              return (
                <View key={slot} style={styles.slotSection}>
                  <Text style={[styles.slotHeader, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>
                    {SLOT_EMOJI[slot]} {slot.charAt(0).toUpperCase() + slot.slice(1)}
                  </Text>
                  {medsForSlot.map((med) => {
                    const record = selectedDoses.find((d) => d.medicine === med.name && d.slot === slot);
                    const taken = record?.taken ?? false;
                    return (
                      <View key={med.name} style={[styles.medRow, { borderBottomColor: colors.border }]}>
                        <View style={[styles.statusDot, { backgroundColor: taken ? "#10B981" : "#EF4444" }]} />
                        <Text style={[styles.medRowName, { color: colors.foreground, fontFamily: "Inter_500Medium" }]}>{med.name}</Text>
                        <Text style={[styles.medRowStatus, { color: taken ? "#10B981" : "#EF4444", fontFamily: "Inter_500Medium" }]}>
                          {taken ? "✓ Taken" : "✗ Missed"}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              );
            })
          )}
        </View>

        {/* Weekly summary */}
        <Text style={[styles.summaryTitle, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>Weekly Summary</Text>
        {weekDates.map((date) => {
          const stats = getDayStats(date);
          const key = dateStr(date);
          const isToday = key === today;
          if (stats.total === 0) return null;
          const barColor = stats.pct === 100 ? "#10B981" : stats.pct > 50 ? "#F59E0B" : "#EF4444";
          return (
            <View key={key} style={styles.summaryRow}>
              <Text style={[styles.summaryDay, { color: isToday ? colors.primary : colors.mutedForeground, fontFamily: isToday ? "Inter_600SemiBold" : "Inter_400Regular" }]}>
                {DAYS[date.getDay()]} {date.getDate()}
              </Text>
              <View style={[styles.summaryBar, { backgroundColor: colors.border }]}>
                <View style={[styles.summaryFill, { width: `${stats.pct}%`, backgroundColor: barColor }]} />
              </View>
              <Text style={[styles.summaryPct, { color: barColor, fontFamily: "Inter_600SemiBold" }]}>{stats.pct}%</Text>
            </View>
          );
        })}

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
  body: { padding: 16, gap: 14 },
  weekNav: { flexDirection: "row", alignItems: "center", borderRadius: 14, borderWidth: 1, paddingVertical: 10, paddingHorizontal: 14 },
  navBtn: { padding: 4 },
  weekLabel: { flex: 1, textAlign: "center", fontSize: 15 },
  daysRow: { flexDirection: "row", gap: 4 },
  dayBtn: { flex: 1, alignItems: "center", paddingVertical: 10, borderRadius: 12, gap: 4 },
  dayLabel: { fontSize: 11 },
  dayNum: { fontSize: 16 },
  dayDot: { width: 5, height: 5, borderRadius: 3 },
  dayDetail: { borderRadius: 16, borderWidth: 1, padding: 16, gap: 12 },
  dayDetailHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  dayDetailTitle: { fontSize: 15, flex: 1 },
  todayTag: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  todayText: { fontSize: 12 },
  empty: { alignItems: "center", paddingVertical: 16, gap: 10 },
  emptyText: { fontSize: 14, textAlign: "center" },
  trackerBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10, borderWidth: 1 },
  slotSection: { gap: 8 },
  slotHeader: { fontSize: 13, textTransform: "uppercase", letterSpacing: 0.5 },
  medRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingBottom: 8, borderBottomWidth: 0.5 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  medRowName: { flex: 1, fontSize: 14 },
  medRowStatus: { fontSize: 13 },
  summaryTitle: { fontSize: 16, marginBottom: 4 },
  summaryRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  summaryDay: { width: 50, fontSize: 13 },
  summaryBar: { flex: 1, height: 8, borderRadius: 4, overflow: "hidden" },
  summaryFill: { height: 8, borderRadius: 4 },
  summaryPct: { width: 36, textAlign: "right", fontSize: 13 },
});
