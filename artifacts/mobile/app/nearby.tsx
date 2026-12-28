
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator, Linking, Platform, ScrollView,
  StyleSheet, Text, TouchableOpacity, View,
} from "react-native";
import { router } from "expo-router";
import * as Location from "expo-location";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";

interface Place {
  id: number;
  name: string;
  type: "hospital" | "pharmacy" | "clinic";
  lat: number;
  lon: number;
  distance: number;
  address?: string;
}

interface OverpassElement {
  id: number;
  tags?: Record<string, string>;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
}

interface OverpassResponse {
  elements: OverpassElement[];
}

function haversine(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;

  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function formatDist(m: number): string {
  return m < 1000
    ? `${Math.round(m)}m away`
    : `${(m / 1000).toFixed(1)}km away`;
}

const TYPE_ICONS: Record<Place["type"], string> = {
  hospital: "🏥",
  pharmacy: "💊",
  clinic: "🩺",
};

const TYPE_COLORS: Record<Place["type"], string> = {
  hospital: "#EF4444",
  pharmacy: "#10B981",
  clinic: "#0EA5E9",
};

const TYPE_LABELS: Record<Place["type"], string> = {
  hospital: "Hospital",
  pharmacy: "Pharmacy",
  clinic: "Clinic",
};

// Try all servers together instead of waiting one by one.
const OVERPASS_SERVERS = [
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass-api.de/api/interpreter",
  "https://overpass.openstreetmap.ru/api/interpreter",
];

const CACHE_PREFIX = "nearby-places-fast-v1";

export default function NearbyScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();

  const [loading, setLoading] = useState(false);
  const [places, setPlaces] = useState<Place[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [userLoc, setUserLoc] = useState<{
    lat: number;
    lon: number;
  } | null>(null);

  const [filter, setFilter] = useState<
    "all" | Place["type"]
  >("all");

  const [usingCache, setUsingCache] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const topPad =
    Platform.OS === "web" ? 67 : insets.top;

  const cacheKeyFor = (lat: number, lon: number) =>
    `${CACHE_PREFIX}:${lat.toFixed(2)}:${lon.toFixed(2)}`;

  // Fetch data from multiple mirrors in parallel.
  // First valid response wins.
  const fetchOverpass = async (
    query: string
  ): Promise<OverpassResponse> => {
    const controllers = OVERPASS_SERVERS.map(
      () => new AbortController()
    );

    const requests = OVERPASS_SERVERS.map(
      async (server, index) => {
        let timer: ReturnType<typeof setTimeout> | undefined;

        try {
          timer = setTimeout(
            () => controllers[index].abort(),
            12000
          );

          const response = await fetch(server, {
            method: "POST",
            headers: {
              "Content-Type":
                "application/x-www-form-urlencoded; charset=UTF-8",
              Accept: "application/json",
            },
            body: `data=${encodeURIComponent(query)}`,
            signal: controllers[index].signal,
          });

          if (!response.ok) {
            throw new Error(`Server HTTP ${response.status}`);
          }

          const raw = await response.text();

          let data: unknown;

          try {
            data = JSON.parse(raw);
          } catch {
            throw new Error("Invalid map server response");
          }

          if (
            !data ||
            typeof data !== "object" ||
            !Array.isArray(
              (data as OverpassResponse).elements
            )
          ) {
            throw new Error("Invalid hospital data");
          }

          return data as OverpassResponse;
        } finally {
          if (timer) clearTimeout(timer);
        }
      }
    );

    return new Promise((resolve, reject) => {
      let failures = 0;
      let lastError: unknown;
      let completed = false;

      requests.forEach((request) => {
        request
          .then((data) => {
            if (completed) return;

            completed = true;

            // Stop other requests after a successful response.
            controllers.forEach((controller) =>
              controller.abort()
            );

            resolve(data);
          })
          .catch((err) => {
            failures++;
            lastError = err;

            if (
              failures === requests.length &&
              !completed
            ) {
              completed = true;
              reject(lastError);
            }
          });
      });
    });
  };

  const fetchNearby = async () => {
    if (loading) return;

    setLoading(true);
    setError(null);
    setRefreshing(false);

    try {
      const servicesEnabled =
        await Location.hasServicesEnabledAsync();

      if (!servicesEnabled) {
        throw new Error(
          "Location/GPS is turned off. Please enable it in your device settings and try again."
        );
      }

      const { status } =
        await Location.requestForegroundPermissionsAsync();

      if (status !== "granted") {
        throw new Error(
          "Location permission required to find nearby places."
        );
      }

      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const lat = loc.coords.latitude;
      const lon = loc.coords.longitude;

      setUserLoc({ lat, lon });

      const cacheKey = cacheKeyFor(lat, lon);

      // Display saved results immediately.
      let cachedPlaces: Place[] = [];

      try {
        const saved = await AsyncStorage.getItem(cacheKey);

        if (saved) {
          const parsedCache = JSON.parse(saved);

          if (Array.isArray(parsedCache)) {
            cachedPlaces = parsedCache
              .filter(
                (p: Place) =>
                  typeof p.lat === "number" &&
                  typeof p.lon === "number"
              )
              .map((p: Place) => ({
                ...p,
                distance: haversine(
                  lat,
                  lon,
                  p.lat,
                  p.lon
                ),
              }))
              .sort(
                (a, b) => a.distance - b.distance
              );
          }
        }
      } catch {
        cachedPlaces = [];
      }

      if (cachedPlaces.length > 0) {
        setPlaces(cachedPlaces);
        setUsingCache(true);
        setRefreshing(true);
      }

      // Keep the original 5 km search radius.
      const query = `
        [out:json][timeout:15];
        (
          node["amenity"~"^(hospital|pharmacy|clinic)$"](around:5000,${lat},${lon});
          way["amenity"~"^(hospital|pharmacy|clinic)$"](around:5000,${lat},${lon});
          node["amenity"="doctors"](around:5000,${lat},${lon});
          way["amenity"="doctors"](around:5000,${lat},${lon});
        );
        out center tags;
      `;

      const data = await fetchOverpass(query);

      const parsed: Place[] = data.elements
        .map((el): Place | null => {
          const elLat = el.lat ?? el.center?.lat;
          const elLon = el.lon ?? el.center?.lon;

          if (
            typeof elLat !== "number" ||
            typeof elLon !== "number"
          ) {
            return null;
          }

          const amenity = el.tags?.amenity;

          const type: Place["type"] =
            amenity === "pharmacy"
              ? "pharmacy"
              : amenity === "clinic" ||
                  amenity === "doctors"
                ? "clinic"
                : "hospital";

          return {
            id: el.id,
            name:
              el.tags?.name ||
              el.tags?.["name:en"] ||
              (type === "pharmacy"
                ? "Pharmacy"
                : type === "clinic"
                  ? "Clinic"
                  : "Hospital"),
            type,
            lat: elLat,
            lon: elLon,
            distance: haversine(
              lat,
              lon,
              elLat,
              elLon
            ),
            address: [
              el.tags?.["addr:street"],
              el.tags?.["addr:city"],
            ]
              .filter(Boolean)
              .join(", "),
          };
        })
        .filter(
          (p): p is Place => p !== null
        )
        .sort(
          (a, b) => a.distance - b.distance
        )
        .slice(0, 30);

      if (parsed.length > 0) {
        setPlaces(parsed);
        setUsingCache(false);
        setError(null);

        // Save successful response for future slow-network use.
        try {
          await AsyncStorage.setItem(
            cacheKey,
            JSON.stringify(parsed)
          );
        } catch {
          // Ignore cache write errors.
        }
      } else if (cachedPlaces.length === 0) {
        setPlaces([]);
        setError(
          "No hospitals or pharmacies found within 5km."
        );
      }
    } catch (e) {
      // Keep old results visible if network fails.
      if (places.length > 0) {
        setUsingCache(true);
        setError(null);
      } else {
        setError(
          e instanceof Error &&
            e.name === "AbortError"
            ? "The request timed out. Please retry."
            : e instanceof Error
              ? e.message
              : "Could not fetch nearby places. Please check your internet connection."
        );
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void fetchNearby();
  }, []);

  const openMaps = (place: Place) => {
    const label = encodeURIComponent(place.name);

    const url =
      Platform.OS === "ios"
        ? `maps:?q=${label}&ll=${place.lat},${place.lon}`
        : `geo:${place.lat},${place.lon}?q=${label}`;

    void Linking.openURL(url);
  };

  const filtered =
    filter === "all"
      ? places
      : places.filter((p) => p.type === filter);

  return (
    <View
      style={[
        styles.root,
        { backgroundColor: colors.background },
      ]}
    >
      <View
        style={[
          styles.header,
          {
            paddingTop: topPad + 8,
            backgroundColor: colors.background,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backBtn}
        >
          <Feather
            name="arrow-left"
            size={22}
            color={colors.foreground}
          />
        </TouchableOpacity>

        <Text
          style={[
            styles.title,
            {
              color: colors.foreground,
              fontFamily: "Inter_700Bold",
            },
          ]}
        >
          Nearby Hospitals
        </Text>

        <TouchableOpacity
          onPress={() => void fetchNearby()}
          style={[
            styles.refreshBtn,
            { backgroundColor: colors.secondary },
          ]}
        >
          <Feather
            name="refresh-cw"
            size={16}
            color={colors.foreground}
          />
        </TouchableOpacity>
      </View>

      <View
        style={[
          styles.filterRow,
          { borderBottomColor: colors.border },
        ]}
      >
        {(
          ["all", "hospital", "pharmacy", "clinic"] as const
        ).map((f) => (
          <TouchableOpacity
            key={f}
            onPress={() => setFilter(f)}
            style={[
              styles.filterChip,
              filter === f && {
                backgroundColor: colors.primary,
              },
            ]}
          >
            <Text
              style={[
                styles.filterText,
                {
                  color:
                    filter === f
                      ? "#fff"
                      : colors.mutedForeground,
                  fontFamily: "Inter_500Medium",
                },
              ]}
            >
              {f === "all" ? "All" : TYPE_LABELS[f]}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.body}
      >
        {loading && (
          <View style={styles.loadingBox}>
            <ActivityIndicator
              size="large"
              color={colors.primary}
            />
            <Text
              style={[
                styles.loadingText,
                {
                  color: colors.mutedForeground,
                  fontFamily: "Inter_400Regular",
                },
              ]}
            >
              {refreshing
                ? "Updating nearby places…"
                : "Finding nearby hospitals & pharmacies…"}
            </Text>
          </View>
        )}

        {usingCache && places.length > 0 && (
          <Text
            style={[
              styles.locationNote,
              {
                color: colors.mutedForeground,
                fontFamily: "Inter_400Regular",
              },
            ]}
          >
            Showing saved nearby places. Updating when network is available.
          </Text>
        )}

        {!loading && error && (
          <View
            style={[
              styles.errorCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
              },
            ]}
          >
            <Feather
              name="map-pin"
              size={32}
              color={colors.mutedForeground}
            />

            <Text
              style={[
                styles.errorText,
                {
                  color: colors.foreground,
                  fontFamily: "Inter_500Medium",
                },
              ]}
            >
              {error}
            </Text>

            <TouchableOpacity
              onPress={() => void fetchNearby()}
              style={[
                styles.retryBtn,
                { backgroundColor: colors.primary },
              ]}
            >
              <Text
                style={{
                  color: "#fff",
                  fontFamily: "Inter_600SemiBold",
                }}
              >
                Try Again
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {!loading && filtered.length > 0 && (
          <>
            <Text
              style={[
                styles.locationNote,
                {
                  color: colors.mutedForeground,
                  fontFamily: "Inter_400Regular",
                },
              ]}
            >
              📍 {filtered.length} places found within 5km
            </Text>

            {filtered.map((place) => {
              const col = TYPE_COLORS[place.type];

              return (
                <TouchableOpacity
                  key={`${place.type}-${place.id}`}
                  style={[
                    styles.placeCard,
                    {
                      backgroundColor: colors.card,
                      borderColor: colors.border,
                    },
                  ]}
                  onPress={() => openMaps(place)}
                  activeOpacity={0.8}
                >
                  <View
                    style={[
                      styles.placeIcon,
                      { backgroundColor: col + "15" },
                    ]}
                  >
                    <Text style={styles.placeEmoji}>
                      {TYPE_ICONS[place.type]}
                    </Text>
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text
                      style={[
                        styles.placeName,
                        {
                          color: colors.foreground,
                          fontFamily: "Inter_600SemiBold",
                        },
                      ]}
                      numberOfLines={1}
                    >
                      {place.name}
                    </Text>

                    <View style={styles.placeRow}>
                      <View
                        style={[
                          styles.typeTag,
                          { backgroundColor: col + "15" },
                        ]}
                      >
                        <Text
                          style={[
                            styles.typeText,
                            {
                              color: col,
                              fontFamily: "Inter_500Medium",
                            },
                          ]}
                        >
                          {TYPE_LABELS[place.type]}
                        </Text>
                      </View>

                      <Text
                        style={[
                          styles.distText,
                          {
                            color: colors.mutedForeground,
                            fontFamily: "Inter_400Regular",
                          },
                        ]}
                      >
                        {formatDist(place.distance)}
                      </Text>
                    </View>

                    {!!place.address && (
                      <Text
                        style={[
                          styles.addressText,
                          {
                            color: colors.mutedForeground,
                            fontFamily: "Inter_400Regular",
                          },
                        ]}
                        numberOfLines={1}
                      >
                        {place.address}
                      </Text>
                    )}
                  </View>

                  <Feather
                    name="map-pin"
                    size={18}
                    color={col}
                  />
                </TouchableOpacity>
              );
            })}
          </>
        )}
        <View style={{ height: insets.bottom + 32 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },

  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 0.5,
    gap: 12,
  },

  backBtn: { padding: 6 },
  title: { flex: 1, fontSize: 20 },

  refreshBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },

  filterRow: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 0.5,
  },

  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
  },

  filterText: { fontSize: 13 },

  body: {
    padding: 16,
    gap: 12,
  },

  loadingBox: {
    alignItems: "center",
    paddingTop: 60,
    gap: 16,
  },

  loadingText: {
    fontSize: 14,
    textAlign: "center",
  },

  errorCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 24,
    alignItems: "center",
    gap: 12,
  },

  errorText: {
    fontSize: 15,
    textAlign: "center",
    lineHeight: 22,
  },

  retryBtn: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },

  locationNote: {
    fontSize: 13,
    marginBottom: 4,
  },

  placeCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
  },

  placeIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },

  placeEmoji: { fontSize: 22 },
  placeName: { fontSize: 15, marginBottom: 6 },

  placeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  typeTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 20,
  },

  typeText: { fontSize: 11 },
  distText: { fontSize: 12 },

  addressText: {
    fontSize: 12,
    marginTop: 4,
  },
});
