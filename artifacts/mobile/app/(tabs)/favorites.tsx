import React, { useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Platform,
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
import { apiSearchMedicine } from "@/services/api";
import { MedicineCard } from "@/components/MedicineCard";
import { MedicineCardSkeleton } from "@/components/SkeletonLoader";
import { EmptyState } from "@/components/EmptyState";
import type { MedicineInfo } from "@/types/medicine";

export default function FavoritesScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { favorites, toggleFavorite, isFavorited, recentMedicines, setCurrentMedicine } = useApp();

  const [loadingName, setLoadingName] = useState<string | null>(null);

  const getCachedMedicine = (name: string): MedicineInfo | undefined =>
    recentMedicines.find((m) => m.name === name);

  const openMedicine = async (name: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const cached = getCachedMedicine(name);
    if (cached) {
      setCurrentMedicine(cached);
      router.push(`/medicine/${encodeURIComponent(name)}`);
      return;
    }

    setLoadingName(name);
    try {
      const data = await apiSearchMedicine(name);
      if (!data.error) {
        setCurrentMedicine(data);
        router.push(`/medicine/${encodeURIComponent(data.name)}`);
      }
    } catch {
      // Failed silently – user can retry
    } finally {
      setLoadingName(null);
    }
  };

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 16 }]}>
        <Text style={[styles.title, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>
          Saved Medicines
        </Text>
        <Text style={[styles.count, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
          {favorites.length} {favorites.length === 1 ? "medicine" : "medicines"}
        </Text>
      </View>

      {favorites.length === 0 ? (
        <EmptyState
          icon="heart"
          title="No saved medicines"
          description="Search for a medicine and tap the heart icon to save it here for quick access."
          actionLabel="Search Medicines"
          onAction={() => router.push("/search")}
        />
      ) : (
        <FlatList
          data={favorites}
          keyExtractor={(item) => item}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          renderItem={({ item: name }) => {
            const cached = getCachedMedicine(name);
            if (cached) {
              return (
                <MedicineCard
                  medicine={cached}
                  onPress={() => openMedicine(name)}
                  onFavorite={() => toggleFavorite(name)}
                  isFavorite={isFavorited(name)}
                />
              );
            }
            // Show a placeholder card
            return loadingName === name ? (
              <MedicineCardSkeleton />
            ) : (
              <TouchableOpacity
                style={[styles.placeholderCard, { backgroundColor: colors.card, borderColor: colors.border }]}
                onPress={() => openMedicine(name)}
                activeOpacity={0.75}
              >
                <View style={styles.placeholderRow}>
                  <View style={[styles.iconBg, { backgroundColor: colors.primary + "20" }]}>
                    <Feather name="activity" size={20} color={colors.primary} />
                  </View>
                  <Text style={[styles.placeholderName, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>
                    {name}
                  </Text>
                  <View style={styles.placeholderRight}>
                    <TouchableOpacity onPress={() => toggleFavorite(name)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                      <Feather name="heart" size={18} color={colors.destructive} />
                    </TouchableOpacity>
                    <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
                  </View>
                </View>
              </TouchableOpacity>
            );
          }}
          ListFooterComponent={<View style={{ height: Platform.OS === "web" ? 34 : insets.bottom + 80 }} />}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 8,
  },
  title: { fontSize: 26 },
  count: { fontSize: 14, marginTop: 2, marginBottom: 12 },
  list: { paddingHorizontal: 20, paddingTop: 8 },
  placeholderCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    marginBottom: 12,
  },
  placeholderRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  iconBg: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  placeholderName: {
    fontSize: 16,
    flex: 1,
  },
  placeholderRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
});
