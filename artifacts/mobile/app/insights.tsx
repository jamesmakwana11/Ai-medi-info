import React, { useEffect, useMemo, useState } from "react";
import {
  Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { getHistory, clearHistory } from "@/services/storage";
import type { HistoryItem } from "@/types/medicine";
import { Alert } from "react-native";

function dateStr(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function getLast7Days(): string[] {
  const today = new Date();
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today); d.setDate(today.getDate() - (6 - i)); return dateStr(d);
  });
}

function dayLabel(dateKey: string): string {
  const d = new Date(dateKey + "T12:00:00");
  return d.toLocaleDateString("en-IN", { weekday: "short" });
}

export default function InsightsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  useEffect(() => { getHistory().then(setHistory); }, []);

  const stats = useMemo(() => {
    const freq: Record<string, number> = {};
    history.forEach((h) => { freq[h.name] = (freq[h.name] ?? 0) + 1; });
    const topMeds = Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 8);
    const maxFreq = topMeds[0]?.[1] ?? 1;

    const last7 = getLast7Days();
    const dailyCounts: Record<string, number> = {};
    last7.forEach((d) => { dailyCounts[d] = 0; });
    history.forEach((h) => {
      const d = dateStr(new Date(h.timestamp));
      if (dailyCounts[d] !== undefined) dailyCounts[d]++;
    });
    const maxDaily = Math.max(...Object.values(dailyCounts), 1);

    const thisWeek = last7.reduce((sum, d) => sum + dailyCounts[d], 0);
    const today = dateStr(new Date());
    const todayCount = dailyCounts[today] ?? 0;

    return { freq, topMeds, maxFreq, last7, dailyCounts, maxDaily, thisWeek, todayCount, total: history.length };
  }, [history]);

  const handleClear = () => {
    Alert.alert("Clear History", "This will delete all search history. Are you sure?", [
      { text: "Cancel", style: "cancel" },
      { text: "Clear", style: "destructive", onPress: async () => {
        await clearHistory(); setHistory([]);
      }},
    ]);
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 8, backgroundColor: colors.background, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>Search Insights 📊</Text>
        {history.length > 0 && (
          <TouchableOpacity onPress={handleClear} style={styles.clearBtn}>
            <Feather name="trash-2" size={18} color={colors.mutedForeground} />
          </TouchableOpacity>
        )}
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
        {history.length === 0 ? (
          <View style={styles.empty}>
            <Feather name="bar-chart-2" size={48} color={colors.mutedForeground} />
            <Text style={[styles.emptyTitle, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>No search history yet</Text>
            <Text style={[styles.emptyDesc, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
              Start searching medicines to see your insights
            </Text>
            <TouchableOpacity onPress={() => router.push("/(tabs)/search")} style={[styles.searchBtn, { backgroundColor: colors.primary }]}>
              <Text style={[{ color: "#fff", fontFamily: "Inter_600SemiBold", fontSize: 14 }]}>Search Medicine</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {/* Overview cards */}
            <View style={styles.statsRow}>
              {[
                { label: "Total Searches", value: stats.total, icon: "search" as const, color: colors.primary },
                { label: "This Week", value: stats.thisWeek, icon: "calendar" as const, color: "#10B981" },
                { label: "Today", value: stats.todayCount, icon: "clock" as const, color: "#F59E0B" },
              ].map((s, i) => (
                <View key={i} style={[styles.statCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <View style={[styles.statIcon, { backgroundColor: s.color + "15" }]}>
                    <Feather name={s.icon} size={16} color={s.color} />
                  </View>
                  <Text style={[styles.statValue, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>{s.value}</Text>
                  <Text style={[styles.statLabel, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>{s.label}</Text>
                </View>
              ))}
            </View>

            {/* Daily activity chart */}
            <View style={[styles.chartCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.chartTitle, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>Daily Activity — Last 7 Days</Text>
              <View style={styles.barChart}>
                {stats.last7.map((d, i) => {
                  const count = stats.dailyCounts[d] ?? 0;
                  const height = stats.maxDaily > 0 ? Math.max((count / stats.maxDaily) * 100, count > 0 ? 6 : 0) : 0;
                  const isToday = d === dateStr(new Date());
                  return (
                    <View key={i} style={styles.barCol}>
                      <Text style={[styles.barCount, { color: count > 0 ? colors.primary : colors.muted, fontFamily: "Inter_600SemiBold" }]}>
                        {count > 0 ? count : ""}
                      </Text>
                      <View style={styles.barTrack}>
                        <View style={[styles.barFill, { height: `${height}%`, backgroundColor: isToday ? colors.primary : colors.primary + "70" }]} />
                      </View>
                      <Text style={[styles.barDay, { color: isToday ? colors.primary : colors.mutedForeground, fontFamily: isToday ? "Inter_600SemiBold" : "Inter_400Regular" }]}>
                        {dayLabel(d)}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </View>

            {/* Top medicines */}
            {stats.topMeds.length > 0 && (
              <View style={[styles.chartCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Text style={[styles.chartTitle, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>Most Searched Medicines</Text>
                {stats.topMeds.map(([name, count], i) => {
                  const barWidth = Math.round((count / stats.maxFreq) * 100);
                  const rankColors = ["#6C63FF", "#10B981", "#F59E0B", "#EF4444", "#0EA5E9", "#EC4899", "#8B5CF6", "#14B8A6"];
                  const barColor = rankColors[i % rankColors.length];
                  return (
                    <TouchableOpacity key={name} onPress={() => router.push({ pathname: "/(tabs)/search", params: { q: name } })}
                      style={styles.topMedRow} activeOpacity={0.7}>
                      <View style={[styles.rankBadge, { backgroundColor: barColor + "20" }]}>
                        <Text style={[styles.rankText, { color: barColor, fontFamily: "Inter_700Bold" }]}>#{i + 1}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.topMedName, { color: colors.foreground, fontFamily: "Inter_500Medium" }]}>{name}</Text>
                        <View style={[styles.medBar, { backgroundColor: colors.border }]}>
                          <View style={[styles.medBarFill, { width: `${barWidth}%`, backgroundColor: barColor }]} />
                        </View>
                      </View>
                      <Text style={[styles.countText, { color: barColor, fontFamily: "Inter_700Bold" }]}>{count}×</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            {/* Recent history */}
            <View style={[styles.chartCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.chartTitle, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>Recent Searches</Text>
              {history.slice(0, 20).map((h, i) => (
                <TouchableOpacity key={i} onPress={() => router.push({ pathname: "/(tabs)/search", params: { q: h.name } })}
                  style={[styles.historyRow, i > 0 && { borderTopWidth: 0.5, borderTopColor: colors.border }]}>
                  <Feather name="clock" size={14} color={colors.mutedForeground} />
                  <Text style={[styles.historyName, { color: colors.foreground, fontFamily: "Inter_400Regular" }]}>{h.name}</Text>
                  <Text style={[styles.historyTime, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
                    {new Date(h.timestamp).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}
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
  clearBtn: { padding: 6 },
  body: { padding: 16, gap: 14 },
  empty: { alignItems: "center", paddingTop: 60, gap: 12 },
  emptyTitle: { fontSize: 18 },
  emptyDesc: { fontSize: 14, textAlign: "center", lineHeight: 20 },
  searchBtn: { paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12, marginTop: 8 },
  statsRow: { flexDirection: "row", gap: 10 },
  statCard: { flex: 1, borderRadius: 14, borderWidth: 1, padding: 14, alignItems: "center", gap: 6 },
  statIcon: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  statValue: { fontSize: 22 },
  statLabel: { fontSize: 11, textAlign: "center" },
  chartCard: { borderRadius: 16, borderWidth: 1, padding: 16 },
  chartTitle: { fontSize: 15, marginBottom: 16 },
  barChart: { flexDirection: "row", alignItems: "flex-end", height: 120, gap: 4 },
  barCol: { flex: 1, alignItems: "center", gap: 4, height: "100%" },
  barCount: { fontSize: 11, height: 16 },
  barTrack: { flex: 1, width: "100%", justifyContent: "flex-end" },
  barFill: { width: "100%", borderRadius: 4, minHeight: 3 },
  barDay: { fontSize: 10, height: 16 },
  topMedRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8 },
  rankBadge: { width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  rankText: { fontSize: 12 },
  topMedName: { fontSize: 14, marginBottom: 5 },
  medBar: { height: 5, borderRadius: 3, overflow: "hidden" },
  medBarFill: { height: 5, borderRadius: 3 },
  countText: { fontSize: 14, minWidth: 30, textAlign: "right" },
  historyRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10 },
  historyName: { flex: 1, fontSize: 14 },
  historyTime: { fontSize: 12 },
});
