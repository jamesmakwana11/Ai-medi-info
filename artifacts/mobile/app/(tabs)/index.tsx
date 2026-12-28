import React, { useState } from "react";
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { useApp } from "@/context/AppContext";
import { SearchBar } from "@/components/SearchBar";
import { MedicineCard } from "@/components/MedicineCard";

const POPULAR_MEDICINES = [
  { name: "Paracetamol", desc: "Pain & fever" },
  { name: "Ibuprofen", desc: "Anti-inflammatory" },
  { name: "Amoxicillin", desc: "Antibiotic" },
  { name: "Metformin", desc: "Diabetes" },
  { name: "Atorvastatin", desc: "Cholesterol" },
  { name: "Omeprazole", desc: "Acid reflux" },
  { name: "Cetirizine", desc: "Allergy" },
  { name: "Aspirin", desc: "Blood thinner" },
];

const QUICK_ACTIONS = [
  { icon: "camera" as const, label: "Scan\nMedicine", route: "/(tabs)/scan", color: "#0EA5E9" },
  { icon: "columns" as const, label: "Compare\nMedicines", route: "/compare", color: "#8B5CF6" },
  { icon: "activity" as const, label: "Disease\nSearch", route: "/disease", color: "#10B981" },
  { icon: "link" as const, label: "Drug\nInteraction", route: "/interaction", color: "#F59E0B" },
];

const HEALTH_TOOLS = [
  { icon: "package" as const, label: "Medicine\nCabinet", route: "/cabinet", color: "#0EA5E9", emoji: "💊" },
  { icon: "message-circle" as const, label: "AI\nChat", route: "/chat", color: "#8B5CF6", emoji: "💬" },
  { icon: "check-square" as const, label: "Dose\nTracker", route: "/tracker", color: "#10B981", emoji: "📊" },
  { icon: "user" as const, label: "Kids\nSafe Dose", route: "/kids-dose", color: "#F59E0B", emoji: "👶" },
  { icon: "map-pin" as const, label: "Nearby\nHospitals", route: "/nearby", color: "#EF4444", emoji: "🏥" },
  { icon: "bell" as const, label: "Medicine\nReminders", route: "/reminders", color: "#14B8A6", emoji: "🔔" },
];

export default function HomeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { recentMedicines, history, setCurrentMedicine, toggleFavorite, isFavorited } = useApp();
  const [searchQuery, setSearchQuery] = useState("");

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const handleSearch = () => {
    if (!searchQuery.trim()) return;
    router.push({ pathname: "/(tabs)/search", params: { q: searchQuery.trim() } });
  };

  const handlePopularPress = (name: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push({ pathname: "/(tabs)/search", params: { q: name } });
  };

  const openMedicine = (medicine: (typeof recentMedicines)[0]) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setCurrentMedicine(medicine);
    router.push(`/medicine/${encodeURIComponent(medicine.name)}`);
  };

  const navigate = (route: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push(route as Parameters<typeof router.push>[0]);
  };

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: colors.background }]}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: Platform.OS === "web" ? 34 : insets.bottom + 80 }}
    >
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPad + 16 }]}>
        <View>
          <Text style={[styles.greeting, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
            Welcome to
          </Text>
          <Text style={[styles.appName, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>
            Crocodile Health AI
          </Text>
        </View>
        <TouchableOpacity
          onPress={() => navigate("/emergency-card")}
          style={[styles.sosBtn, { backgroundColor: "#EF444415", borderColor: "#EF444430" }]}
        >
          <Text style={styles.sosBtnText}>SOS</Text>
        </TouchableOpacity>
      </View>

      {/* Search Bar */}
      <View style={styles.searchSection}>
        <SearchBar
          value={searchQuery}
          onChangeText={setSearchQuery}
          onSubmit={handleSearch}
          placeholder="Search any medicine..."
          style={{ flex: 1 }}
        />
        <TouchableOpacity
          style={[styles.searchBtn, { backgroundColor: colors.primary }]}
          onPress={handleSearch}
          activeOpacity={0.85}
        >
          <Feather name="search" size={18} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* Quick Actions */}
      <View style={styles.section}>
        <View style={styles.quickActions}>
          {QUICK_ACTIONS.map((action, i) => (
            <TouchableOpacity
              key={i}
              style={[styles.quickAction, { backgroundColor: action.color + "12", borderColor: action.color + "25" }]}
              onPress={() => navigate(action.route)}
              activeOpacity={0.8}
            >
              <View style={[styles.quickActionIcon, { backgroundColor: action.color + "20" }]}>
                <Feather name={action.icon} size={20} color={action.color} />
              </View>
              <Text style={[styles.quickActionLabel, { color: colors.foreground, fontFamily: "Inter_500Medium" }]}>
                {action.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Health Tools */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.foreground, fontFamily: "Inter_600SemiBold", marginBottom: 14 }]}>
          Health Tools
        </Text>
        <View style={styles.toolsGrid}>
          {HEALTH_TOOLS.map((tool, i) => (
            <TouchableOpacity
              key={i}
              style={[styles.toolCard, { backgroundColor: colors.card, borderColor: colors.border }]}
              onPress={() => navigate(tool.route)}
              activeOpacity={0.8}
            >
              <Text style={styles.toolEmoji}>{tool.emoji}</Text>
              <Text style={[styles.toolLabel, { color: colors.foreground, fontFamily: "Inter_500Medium" }]}>
                {tool.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Emergency Card Banner */}
      <View style={styles.section}>
        <TouchableOpacity
          style={[styles.emergencyBanner, { backgroundColor: "#EF444410", borderColor: "#EF444430" }]}
          onPress={() => navigate("/emergency-card")}
          activeOpacity={0.85}
        >
          <View style={[styles.emergencyIcon, { backgroundColor: "#EF4444" }]}>
            <Text style={styles.emergencyIconText}>SOS</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.emergencyTitle, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>
              Emergency Medical Card
            </Text>
            <Text style={[styles.emergencyDesc, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
              Share your allergies & medicines in one tap
            </Text>
          </View>
          <Feather name="arrow-right" size={18} color="#EF4444" />
        </TouchableOpacity>
      </View>

      {/* Recent Medicines */}
      {recentMedicines.length > 0 && (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>
              Recently Viewed
            </Text>
            <TouchableOpacity onPress={() => router.push("/(tabs)/search")}>
              <Text style={[styles.seeAll, { color: colors.primary, fontFamily: "Inter_500Medium" }]}>See all</Text>
            </TouchableOpacity>
          </View>
          {recentMedicines.slice(0, 3).map((med, i) => (
            <MedicineCard
              key={i}
              medicine={med}
              onPress={() => openMedicine(med)}
              onFavorite={() => toggleFavorite(med.name)}
              isFavorite={isFavorited(med.name)}
            />
          ))}
        </View>
      )}

      {/* Recent Searches */}
      {history.length > 0 && recentMedicines.length === 0 && (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.foreground, fontFamily: "Inter_600SemiBold", marginBottom: 12 }]}>
            Recent Searches
          </Text>
          <View style={styles.chipRow}>
            {history.slice(0, 6).map((h, i) => (
              <TouchableOpacity
                key={i}
                style={[styles.chip, { backgroundColor: colors.secondary, borderColor: colors.border }]}
                onPress={() => handlePopularPress(h.name)}
              >
                <Feather name="clock" size={12} color={colors.mutedForeground} />
                <Text style={[styles.chipText, { color: colors.foreground, fontFamily: "Inter_400Regular" }]}>
                  {h.name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}

      {/* Popular Medicines */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>
            Popular Medicines
          </Text>
        </View>
        <View style={styles.popularGrid}>
          {POPULAR_MEDICINES.map((med, i) => (
            <TouchableOpacity
              key={i}
              style={[styles.popularCard, { backgroundColor: colors.card, borderColor: colors.border }]}
              onPress={() => handlePopularPress(med.name)}
              activeOpacity={0.75}
            >
              <View style={[styles.popularIcon, { backgroundColor: colors.primary + "15" }]}>
                <Feather name="activity" size={16} color={colors.primary} />
              </View>
              <Text style={[styles.popularName, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]} numberOfLines={1}>
                {med.name}
              </Text>
              <Text style={[styles.popularDesc, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]} numberOfLines={1}>
                {med.desc}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Powered by */}
      <View style={styles.section}>
        <View style={[styles.poweredBy, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Feather name="zap" size={14} color={colors.primary} />
          <Text style={[styles.poweredByText, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
            Powered by <Text style={[{ color: colors.primary, fontFamily: "Inter_600SemiBold" }]}>Crocodile Health AI</Text> — Advanced AI for health information
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  greeting: { fontSize: 13, marginBottom: 2 },
  appName: { fontSize: 26 },
  sosBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  sosBtnText: { color: "#EF4444", fontWeight: "900", fontSize: 14, fontFamily: "Inter_700Bold" } as const,
  searchSection: {
    flexDirection: "row",
    paddingHorizontal: 20,
    gap: 10,
    marginBottom: 8,
  },
  searchBtn: {
    width: 50,
    height: 50,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  section: {
    paddingHorizontal: 20,
    marginTop: 20,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  sectionTitle: { fontSize: 17 },
  seeAll: { fontSize: 14 },
  quickActions: {
    flexDirection: "row",
    gap: 10,
  },
  quickAction: {
    flex: 1,
    alignItems: "center",
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    gap: 8,
  },
  quickActionIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  quickActionLabel: {
    fontSize: 10,
    textAlign: "center",
    lineHeight: 14,
  },
  toolsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  toolCard: {
    width: "31%",
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    alignItems: "center",
    gap: 8,
  },
  toolEmoji: { fontSize: 26 },
  toolLabel: {
    fontSize: 11,
    textAlign: "center",
    lineHeight: 15,
  },
  emergencyBanner: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 18,
    borderWidth: 1.5,
    padding: 16,
    gap: 14,
  },
  emergencyIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  emergencyIconText: { color: "#fff", fontWeight: "900", fontSize: 12 },
  emergencyTitle: { fontSize: 15, marginBottom: 3 },
  emergencyDesc: { fontSize: 13, lineHeight: 18 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    gap: 5,
  },
  chipText: { fontSize: 13 },
  popularGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  popularCard: {
    width: "47%",
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  popularIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  popularName: { fontSize: 14 },
  popularDesc: { fontSize: 12 },
  poweredBy: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
  },
  poweredByText: { fontSize: 13, flex: 1, lineHeight: 18 },
});
