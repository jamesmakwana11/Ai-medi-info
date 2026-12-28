import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { useApp } from "@/context/AppContext";
import { apiSearchMedicine, RateLimitError } from "@/services/api";
import { MedicineCard } from "@/components/MedicineCard";
import { MedicineCardSkeleton } from "@/components/SkeletonLoader";
import { SearchBar } from "@/components/SearchBar";
import { EmptyState } from "@/components/EmptyState";
import type { MedicineInfo } from "@/types/medicine";

const POPULAR = [
  "Paracetamol", "Ibuprofen", "Amoxicillin", "Metformin",
  "Atorvastatin", "Omeprazole", "Aspirin", "Cetirizine",
  "Azithromycin", "Pantoprazole", "Dolo 650", "Crocin",
];

export default function SearchScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { q } = useLocalSearchParams<{ q?: string }>();
  const { history, addToHistory, addRecentMedicine, setCurrentMedicine, toggleFavorite, isFavorited } = useApp();

  const [query, setQuery] = useState(q ?? "");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<MedicineInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [retryAfter, setRetryAfter] = useState(0);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const requestIdRef = useRef(0);

  // Re-run whenever a new medicine is selected from Home, including when this
  // tab is already mounted and a previous search is still visible.
  useEffect(() => {
    const incoming = typeof q === "string" ? q.trim() : "";
    if (!incoming) return;
    setQuery(incoming);
    void search(incoming);
    // search is intentionally invoked for each route-param change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  // Countdown timer for rate-limit
  useEffect(() => {
    if (retryAfter <= 0) return;
    countdownRef.current = setInterval(() => {
      setRetryAfter((c) => {
        if (c <= 1) {
          if (countdownRef.current) clearInterval(countdownRef.current);
          return 0;
        }
        return c - 1;
      });
    }, 1000);
    return () => { if (countdownRef.current) clearInterval(countdownRef.current); };
  }, [retryAfter > 0]);  // eslint-disable-line react-hooks/exhaustive-deps

  const search = async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed) return;
    const requestId = ++requestIdRef.current;
    Keyboard.dismiss();
    setQuery(trimmed);
    setLoading(true);
    setError(null);
    setResult(null);
    setHasSearched(true);
    setRetryAfter(0);

    try {
      const data = await apiSearchMedicine(trimmed);
      if (requestId !== requestIdRef.current) return;
      if (data.error) {
        setError(data.error);
      } else {
        setResult(data);
        await addToHistory(data.name);
        await addRecentMedicine(data);
      }
    } catch (e) {
      if (requestId !== requestIdRef.current) return;
      if (e instanceof RateLimitError) {
        setRetryAfter(e.retryAfter);
        setError(`API rate limit reached. Please wait ${e.retryAfter} seconds and try again.`);
      } else {
        setError(e instanceof Error ? e.message : "Failed to search. Please try again.");
      }
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  };

  const openDetail = (medicine: MedicineInfo) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setCurrentMedicine(medicine);
    router.push(`/medicine/${encodeURIComponent(medicine.name)}`);
  };

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 16, backgroundColor: colors.background }]}>
        <Text style={[styles.headerTitle, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>
          Medicine Search
        </Text>
        <SearchBar
          value={query}
          onChangeText={(t) => { setQuery(t); setRetryAfter(0); }}
          onSubmit={() => void search(query)}
          onClear={() => { setResult(null); setError(null); setHasSearched(false); setRetryAfter(0); }}
          placeholder="Search medicines, e.g. Paracetamol"
          style={{ marginTop: 12 }}
        />
        {query.length > 0 && (
          <TouchableOpacity
            style={[
              styles.searchBtn,
              { backgroundColor: retryAfter > 0 ? colors.mutedForeground : colors.primary },
            ]}
            onPress={() => retryAfter <= 0 && void search(query)}
            activeOpacity={0.85}
            disabled={retryAfter > 0}
          >
            {retryAfter > 0 ? (
              <Text style={[styles.searchBtnText, { fontFamily: "Inter_600SemiBold" }]}>
                Wait {retryAfter}s…
              </Text>
            ) : (
              <>
                <Feather name="search" size={16} color="#fff" />
                <Text style={[styles.searchBtnText, { fontFamily: "Inter_600SemiBold" }]}>Search</Text>
              </>
            )}
          </TouchableOpacity>
        )}
      </View>

      {loading ? (
        <View style={styles.body}>
          <View style={[styles.loadingNotice, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <ActivityIndicator size="small" color={colors.primary} />
            <Text style={[styles.loadingNoticeText, { color: colors.foreground, fontFamily: "Inter_500Medium" }]}>
              Searching medicine information…
            </Text>
          </View>
          <MedicineCardSkeleton />
          <MedicineCardSkeleton />
        </View>
      ) : error ? (
        <View style={styles.body}>
          <View style={[styles.errorCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Feather
              name={retryAfter > 0 ? "clock" : "alert-circle"}
              size={28}
              color={retryAfter > 0 ? "#F59E0B" : colors.destructive}
            />
            <Text
              style={[
                styles.errorText,
                { color: retryAfter > 0 ? "#F59E0B" : colors.destructive, fontFamily: "Inter_500Medium" },
              ]}
            >
              {error}
            </Text>
            {retryAfter > 0 ? (
              <View style={styles.countdownRow}>
                <ActivityIndicator size="small" color="#F59E0B" />
                <Text style={[styles.countdownText, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
                  Auto-retry available in {retryAfter}s
                </Text>
              </View>
            ) : (
              <TouchableOpacity
                onPress={() => void search(query)}
                style={[styles.retryBtn, { borderColor: colors.destructive }]}
              >
                <Text style={[{ color: colors.destructive, fontFamily: "Inter_600SemiBold", fontSize: 14 }]}>
                  Retry
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      ) : result ? (
        <FlatList
          data={[result]}
          keyExtractor={(_, i) => String(i)}
          contentContainerStyle={styles.body}
          renderItem={({ item }) => (
            <MedicineCard
              medicine={item}
              onPress={() => openDetail(item)}
              onFavorite={() => void toggleFavorite(item.name)}
              isFavorite={isFavorited(item.name)}
            />
          )}
        />
      ) : !hasSearched ? (
        <FlatList
          data={[]}
          keyExtractor={(_, i) => String(i)}
          renderItem={null}
          ListHeaderComponent={
            <View style={styles.body}>
              {history.length > 0 && (
                <View style={styles.section}>
                  <Text style={[styles.sectionTitle, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>
                    Recent Searches
                  </Text>
                  <View style={styles.chipRow}>
                    {history.slice(0, 8).map((h, i) => (
                      <TouchableOpacity
                        key={i}
                        style={[styles.chip, { backgroundColor: colors.secondary, borderColor: colors.border }]}
                        onPress={() => void search(h.name)}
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
              <View style={styles.section}>
                <Text style={[styles.sectionTitle, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>
                  Popular Medicines
                </Text>
                <View style={styles.chipRow}>
                  {POPULAR.map((med, i) => (
                    <TouchableOpacity
                      key={i}
                      style={[styles.chip, { backgroundColor: colors.primary + "12", borderColor: colors.primary + "30" }]}
                      onPress={() => void search(med)}
                    >
                      <Text style={[styles.chipText, { color: colors.primary, fontFamily: "Inter_500Medium" }]}>
                        {med}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
              <TouchableOpacity
                style={[styles.interactionBanner, { backgroundColor: "#8B5CF6" + "15", borderColor: "#8B5CF6" + "40" }]}
                onPress={() => router.push("/interaction")}
                activeOpacity={0.8}
              >
                <Feather name="link" size={18} color="#8B5CF6" />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.bannerTitle, { color: "#8B5CF6", fontFamily: "Inter_600SemiBold" }]}>
                    Drug Interaction Checker
                  </Text>
                  <Text style={[styles.bannerDesc, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
                    Check if your medicines are safe together
                  </Text>
                </View>
                <Feather name="arrow-right" size={16} color="#8B5CF6" />
              </TouchableOpacity>
            </View>
          }
        />
      ) : (
        <EmptyState
          icon="search"
          title="No results found"
          description="Try a different medicine name or check the spelling."
          actionLabel="Clear Search"
          onAction={() => { setResult(null); setError(null); setHasSearched(false); setQuery(""); }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    zIndex: 10,
  },
  headerTitle: { fontSize: 26, marginBottom: 4 },
  searchBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: 48,
    borderRadius: 14,
    marginTop: 10,
    gap: 8,
  },
  searchBtnText: { color: "#fff", fontSize: 15 },
  body: { padding: 20, paddingTop: 12 },
  loadingNotice: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, borderWidth: 1, borderRadius: 14, padding: 14, marginBottom: 14 },
  loadingNoticeText: { fontSize: 14 },
  section: { marginBottom: 24 },
  sectionTitle: { fontSize: 16, marginBottom: 12 },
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
  errorCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    alignItems: "center",
    gap: 12,
  },
  errorText: { fontSize: 15, textAlign: "center", lineHeight: 22 },
  retryBtn: {
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  countdownRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  countdownText: { fontSize: 13 },
  interactionBanner: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  bannerTitle: { fontSize: 15, marginBottom: 2 },
  bannerDesc: { fontSize: 13 },
});
