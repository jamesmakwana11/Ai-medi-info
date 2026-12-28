import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { useApp } from "@/context/AppContext";
import { apiScanMedicine } from "@/services/api";
import { MedicineCard } from "@/components/MedicineCard";
import { DisclaimerBanner } from "@/components/DisclaimerBanner";
import type { MedicineInfo } from "@/types/medicine";

export default function ScanScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { addToHistory, addRecentMedicine, setCurrentMedicine, toggleFavorite, isFavorited } = useApp();

  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [selectedBase64, setSelectedBase64] = useState<string | null>(null);
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<MedicineInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState("image/jpeg");

  const pickImage = async (source: "camera" | "gallery") => {
    try {
      let pickerResult: ImagePicker.ImagePickerResult;

      if (source === "camera") {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== "granted") {
          Alert.alert("Permission needed", "Camera access is required to scan medicine.");
          return;
        }
        pickerResult = await ImagePicker.launchCameraAsync({
          mediaTypes: ["images"],
          quality: 0.9,
          base64: true,
          exif: false,
        });
      } else {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== "granted") {
          Alert.alert("Permission needed", "Photo library access is required.");
          return;
        }
        pickerResult = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images"],
          quality: 0.9,
          base64: true,
          allowsEditing: true,
          exif: false,
        });
      }

      if (!pickerResult.canceled && pickerResult.assets[0]) {
        const asset = pickerResult.assets[0];
        const mime = asset.mimeType?.toLowerCase() || (asset.uri.toLowerCase().split("?")[0].endsWith(".png") ? "image/png" : "image/jpeg");
        const base64 = asset.base64 ?? null;
        setSelectedImage(asset.uri);
        setSelectedBase64(base64);
        // A data URI is reliably previewable immediately after capture on Android.
        setPreviewUri(base64 ? `data:${mime};base64,${base64}` : asset.uri);
        setImageMimeType(mime === "image/png" || mime === "image/webp" ? mime : "image/jpeg");
        setResult(null);
        setError(null);
      }
    } catch {
      setError("Failed to pick image. Please try again.");
    }
  };

  const analyze = async () => {
    if (!selectedImage) {
      setError("Please take a photo or choose a medicine image first.");
      return;
    }

    setLoading(true);
    setError(null);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    try {
      let base64: string;
      if (selectedBase64) {
        base64 = selectedBase64;
      } else {
        const response = await fetch(selectedImage);
        const blob = await response.blob();
        base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            const r = reader.result as string;
            resolve(r.split(",")[1] ?? "");
          };
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
      }

      if (!base64) throw new Error("The selected photo could not be read. Please retake the photo or choose it from Gallery.");
      const data = await apiScanMedicine(base64, imageMimeType);

      if (data.error) {
        setError(data.error);
      } else {
        setResult(data);
        await addToHistory(data.name);
        await addRecentMedicine(data);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to analyze image.");
    } finally {
      setLoading(false);
    }
  };

  const openDetail = (medicine: MedicineInfo) => {
    setCurrentMedicine(medicine);
    router.push(`/medicine/${encodeURIComponent(medicine.name)}`);
  };

  const reset = () => {
    setSelectedImage(null);
    setSelectedBase64(null);
    setPreviewUri(null);
    setResult(null);
    setError(null);
  };

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={{ height: topPad + 16 }} />
      <Text style={[styles.title, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>
        Scan Medicine
      </Text>
      <Text style={[styles.subtitle, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
        Take a photo or upload an image of your medicine packaging
      </Text>

      {/* Image Preview / Upload Zone */}
      {selectedImage ? (
        <View style={styles.previewContainer}>
          <Image
            source={{ uri: previewUri ?? selectedImage }}
            style={styles.preview}
            contentFit="cover"
            transition={200}
          />
          <TouchableOpacity
            style={[styles.removeBtn, { backgroundColor: colors.background }]}
            onPress={reset}
          >
            <Feather name="x" size={16} color={colors.foreground} />
          </TouchableOpacity>
          {/* Status badge */}
          {result && (
            <View style={[styles.successBadge, { backgroundColor: colors.accent }]}>
              <Feather name="check" size={12} color="#fff" />
              <Text style={styles.successBadgeText}>Identified</Text>
            </View>
          )}
        </View>
      ) : (
        <View style={[styles.uploadZone, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Feather name="camera" size={40} color={colors.primary} />
          <Text style={[styles.uploadTitle, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>
            Select Medicine Image
          </Text>
          <Text style={[styles.uploadDesc, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
            Take a clear photo of the packaging showing the medicine name
          </Text>
        </View>
      )}

      {/* Action Buttons */}
      <View style={styles.btnRow}>
        <TouchableOpacity
          style={[styles.sourceBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
          onPress={() => pickImage("camera")}
          activeOpacity={0.8}
        >
          <Feather name="camera" size={22} color={colors.primary} />
          <Text style={[styles.sourceBtnText, { color: colors.foreground, fontFamily: "Inter_500Medium" }]}>
            Camera
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.sourceBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
          onPress={() => pickImage("gallery")}
          activeOpacity={0.8}
        >
          <Feather name="image" size={22} color={colors.accent} />
          <Text style={[styles.sourceBtnText, { color: colors.foreground, fontFamily: "Inter_500Medium" }]}>
            Gallery
          </Text>
        </TouchableOpacity>
      </View>

      {selectedImage && !result && (
        <TouchableOpacity
          style={[styles.analyzeBtn, { backgroundColor: loading ? colors.muted : colors.primary }]}
          onPress={analyze}
          disabled={loading}
          activeOpacity={0.85}
        >
          {loading ? (
            <>
              <ActivityIndicator color="#fff" />
              <Text style={[styles.analyzeBtnText, { fontFamily: "Inter_600SemiBold" }]}>
                Analyzing…
              </Text>
            </>
          ) : (
            <>
              <Feather name="zap" size={18} color="#fff" />
              <Text style={[styles.analyzeBtnText, { fontFamily: "Inter_600SemiBold" }]}>
                Analyze with AI
              </Text>
            </>
          )}
        </TouchableOpacity>
      )}

      {loading && (
        <View style={styles.loadingInfo}>
          <Text style={[styles.loadingText, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
            Reading medicine packaging with AI…
          </Text>
        </View>
      )}

      {error && (
        <View style={[styles.errorCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Feather name="alert-circle" size={20} color={colors.destructive} />
          <Text style={[styles.errorText, { color: colors.destructive, fontFamily: "Inter_400Regular" }]}>
            {error}
          </Text>
        </View>
      )}

      {result && !result.error && (
        <View style={styles.resultSection}>
          {/* Show scanned image as thumbnail in result */}
          {selectedImage && (
            <View style={[styles.resultImageRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Image
                source={{ uri: previewUri ?? selectedImage }}
                style={styles.resultThumb}
                contentFit="cover"
                transition={200}
              />
              <View style={{ flex: 1 }}>
                <Text style={[styles.resultImageLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>
                  Scanned Image
                </Text>
                <Text style={[styles.resultImageName, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>
                  {result.name}
                </Text>
                {result.brand_name && result.brand_name !== "Information not available" && (
                  <Text style={[{ color: colors.primary, fontSize: 12, fontFamily: "Inter_400Regular" }]}>
                    {result.brand_name}
                  </Text>
                )}
              </View>
              <TouchableOpacity
                style={[styles.rescanBtn, { backgroundColor: colors.primary + "15" }]}
                onPress={reset}
              >
                <Feather name="refresh-cw" size={14} color={colors.primary} />
                <Text style={[styles.rescanText, { color: colors.primary, fontFamily: "Inter_500Medium" }]}>
                  Rescan
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {result.extracted_text && result.extracted_text !== "Information not available" && (
            <View style={[styles.ocrResult, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.ocrLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>
                Extracted Text from Image
              </Text>
              <Text style={[styles.ocrText, { color: colors.foreground, fontFamily: "Inter_400Regular" }]}>
                {result.extracted_text}
              </Text>
            </View>
          )}
          <Text style={[styles.resultTitle, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>
            Identified Medicine
          </Text>
          <MedicineCard
            medicine={result}
            onPress={() => openDetail(result)}
            onFavorite={() => toggleFavorite(result.name)}
            isFavorite={isFavorited(result.name)}
          />
          <DisclaimerBanner />
        </View>
      )}

      {/* Tips */}
      {!selectedImage && (
        <View style={[styles.tipsCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.tipsTitle, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>
            Tips for best results
          </Text>
          {[
            "Ensure good lighting on the packaging",
            "Capture the medicine name clearly",
            "Hold the camera steady",
            "Show the front label of the medicine",
          ].map((tip, i) => (
            <View key={i} style={styles.tipRow}>
              <Feather name="check-circle" size={14} color={colors.accent} />
              <Text style={[styles.tipText, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
                {tip}
              </Text>
            </View>
          ))}
        </View>
      )}

      <View style={{ height: Platform.OS === "web" ? 34 : insets.bottom + 80 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: 20 },
  title: { fontSize: 26, marginBottom: 6 },
  subtitle: { fontSize: 14, lineHeight: 20, marginBottom: 20 },
  previewContainer: {
    position: "relative",
    borderRadius: 20,
    overflow: "hidden",
    marginBottom: 16,
  },
  preview: {
    width: "100%",
    height: 240,
    borderRadius: 20,
  },
  removeBtn: {
    position: "absolute",
    top: 10,
    right: 10,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    elevation: 2,
  },
  successBadge: {
    position: "absolute",
    bottom: 12,
    left: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  successBadgeText: { color: "#fff", fontSize: 12, fontFamily: "Inter_600SemiBold" } as const,
  uploadZone: {
    borderRadius: 20,
    borderWidth: 2,
    borderStyle: "dashed",
    alignItems: "center",
    padding: 40,
    marginBottom: 16,
    gap: 10,
  },
  uploadTitle: { fontSize: 17 },
  uploadDesc: { fontSize: 13, textAlign: "center", lineHeight: 18 },
  btnRow: { flexDirection: "row", gap: 12, marginBottom: 16 },
  sourceBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: 52,
    borderRadius: 14,
    borderWidth: 1,
    gap: 8,
  },
  sourceBtnText: { fontSize: 15 },
  analyzeBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: 54,
    borderRadius: 14,
    gap: 10,
    marginBottom: 16,
  },
  analyzeBtnText: { color: "#fff", fontSize: 16 },
  loadingInfo: { alignItems: "center", marginBottom: 16 },
  loadingText: { fontSize: 14 },
  errorCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    gap: 10,
    marginBottom: 16,
  },
  errorText: { flex: 1, fontSize: 14, lineHeight: 20 },
  resultSection: { marginTop: 8 },
  resultImageRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    marginBottom: 16,
  },
  resultThumb: {
    width: 64,
    height: 64,
    borderRadius: 12,
  },
  resultImageLabel: { fontSize: 11, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 2 },
  resultImageName: { fontSize: 15, marginBottom: 2 },
  rescanBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  rescanText: { fontSize: 12 },
  ocrResult: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
    marginBottom: 16,
  },
  ocrLabel: { fontSize: 11, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 6 },
  ocrText: { fontSize: 13, lineHeight: 18 },
  resultTitle: { fontSize: 16, marginBottom: 12 },
  tipsCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    marginTop: 8,
    gap: 10,
  },
  tipsTitle: { fontSize: 15, marginBottom: 4 },
  tipRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  tipText: { fontSize: 13, lineHeight: 18, flex: 1 },
});
