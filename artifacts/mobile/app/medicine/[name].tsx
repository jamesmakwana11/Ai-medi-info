import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as Haptics from "expo-haptics";
import * as Speech from "expo-speech";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { useApp } from "@/context/AppContext";
import { apiSearchMedicine } from "@/services/api";
import { getMedicineNote, saveMedicineNote } from "@/services/storage";
import {
  SectionCard,
  InfoRow,
  BulletList,
  Badge,
} from "@/components/SectionCard";
import { DisclaimerBanner } from "@/components/DisclaimerBanner";
import { MedicineDetailSkeleton } from "@/components/SkeletonLoader";
import type { MedicineInfo } from "@/types/medicine";

type Lang = "en" | "hi" | "gu";

function buildSpeechText(medicine: MedicineInfo, lang: Lang): string {
  if (lang === "hi") {
    return (
      medicine.hindi_explanation ??
      `${medicine.name}. उपयोग: ${medicine.uses?.slice(0, 2).join(", ")}. खुराक: ${medicine.dosage}.`
    );
  }
  if (lang === "gu") {
    return (
      medicine.gujarati_explanation ??
      `${medicine.name}. ઉપયોગ: ${medicine.uses?.slice(0, 2).join(", ")}. માત્રા: ${medicine.dosage}.`
    );
  }
  // English — build from fields
  const uses = medicine.uses?.slice(0, 3).join(", ");
  const effects = medicine.side_effects?.slice(0, 2).join(", ");
  return (
    `${medicine.name}. ${medicine.easy_explanation} ` +
    `Used for: ${uses}. Dosage: ${medicine.dosage}. ` +
    `Common side effects: ${effects}. ` +
    (medicine.important_precautions?.[0] ? `Key precaution: ${medicine.important_precautions[0]}.` : "")
  );
}

function speechLocale(lang: Lang): string {
  if (lang === "hi") return "hi-IN";
  if (lang === "gu") return "gu-IN";
  return "en-US";
}

export default function MedicineDetailScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { name: encodedName } = useLocalSearchParams<{ name: string }>();
  const { currentMedicine, setCurrentMedicine, toggleFavorite, isFavorited, settings } =
    useApp();

  const name = decodeURIComponent(encodedName ?? "");
  const [medicine, setMedicine] = useState<MedicineInfo | null>(
    currentMedicine ?? null
  );
  const [loading, setLoading] = useState(!currentMedicine);
  const [error, setError] = useState<string | null>(null);
  const [lang, setLang] = useState<Lang>(
    settings.language === "gu" ? "gu" : settings.language === "hi" ? "hi" : "en"
  );
  const [note, setNote] = useState("");
  const [noteSaved, setNoteSaved] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const speakingRef = useRef(false);

  useEffect(() => {
    const needsFetch = !currentMedicine || currentMedicine.name.toLowerCase() !== name.toLowerCase();
    if (needsFetch && name) {
      setLoading(true);
      setMedicine(null);
      apiSearchMedicine(name)
        .then((data) => {
          if (!data.error) {
            setMedicine(data);
            setCurrentMedicine(data);
          } else {
            setError(data.error ?? "Medicine not found.");
          }
        })
        .catch((e: Error) => setError(e.message))
        .finally(() => setLoading(false));
    }
  }, [name]);

  // Load personal note when medicine loads
  useEffect(() => {
    if (medicine) {
      getMedicineNote(medicine.name)
        .then(setNote)
        .catch(() => {});
    }
  }, [medicine?.name]);

  // Stop speech when leaving screen
  useEffect(() => {
    return () => {
      void Speech.stop();
    };
  }, []);

  const favorited = medicine ? isFavorited(medicine.name) : false;

  const handleFavorite = () => {
    if (!medicine) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    void toggleFavorite(medicine.name);
  };

  const handleShare = async () => {
    if (!medicine) return;
    const uses = medicine.uses?.slice(0, 3).join(", ") ?? "";
    const effects = medicine.side_effects?.slice(0, 3).join(", ") ?? "";
    await Share.share({
      title: `${medicine.name} — MediInfo AI`,
      message:
        `💊 ${medicine.name}${medicine.generic_name !== "Information not available" ? ` (${medicine.generic_name})` : ""}\n\n` +
        `📋 Used for: ${uses}\n\n` +
        `💊 Dosage: ${medicine.dosage}\n\n` +
        `⚠️ Side effects: ${effects}\n\n` +
        `🔖 ${medicine.prescription_required ? "Prescription required" : "OTC – no prescription needed"}\n\n` +
        `⚕️ ${medicine.disclaimer}`,
    });
  };

  const handleVoice = async () => {
    if (!medicine) return;
    if (speakingRef.current) {
      await Speech.stop();
      speakingRef.current = false;
      setSpeaking(false);
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const text = buildSpeechText(medicine, lang);
    speakingRef.current = true;
    setSpeaking(true);
    Speech.speak(text, {
      language: speechLocale(lang),
      rate: 0.9,
      pitch: 1.0,
      onDone: () => { speakingRef.current = false; setSpeaking(false); },
      onError: () => { speakingRef.current = false; setSpeaking(false); },
      onStopped: () => { speakingRef.current = false; setSpeaking(false); },
    });
  };

  const handleSaveNote = async (text: string) => {
    if (!medicine) return;
    await saveMedicineNote(medicine.name, text);
    setNoteSaved(true);
    setTimeout(() => setNoteSaved(false), 2000);
  };

  const langLabel = (l: Lang) => {
    if (l === "en") return "English";
    if (l === "hi") return "हिंदी";
    return "ગુજરાતી";
  };

  const explanationText = () => {
    if (lang === "hi") return medicine?.hindi_explanation ?? medicine?.easy_explanation ?? "";
    if (lang === "gu") return medicine?.gujarati_explanation ?? medicine?.easy_explanation ?? "";
    return medicine?.easy_explanation ?? "";
  };

  if (loading) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background }]}>
        <MedicineDetailSkeleton />
      </View>
    );
  }

  if (error || !medicine) {
    return (
      <View style={[styles.root, styles.center, { backgroundColor: colors.background }]}>
        <Feather name="alert-circle" size={40} color={colors.destructive} />
        <Text style={[styles.errorText, { color: colors.destructive, fontFamily: "Inter_500Medium" }]}>
          {error ?? "Medicine not found."}
        </Text>
        <TouchableOpacity onPress={() => router.back()} style={[styles.backBtn, { backgroundColor: colors.primary }]}>
          <Text style={[{ color: "#fff", fontFamily: "Inter_600SemiBold" }]}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Custom Header */}
      <View
        style={[
          styles.header,
          {
            backgroundColor: colors.background,
            borderBottomColor: colors.border,
            paddingTop: Platform.OS === "web" ? 67 : insets.top,
          },
        ]}
      >
        <TouchableOpacity onPress={() => { void Speech.stop(); router.back(); }} style={styles.backBtnSmall}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]} numberOfLines={1}>
          {medicine.name}
        </Text>
        {/* Voice button */}
        <TouchableOpacity onPress={() => void handleVoice()} style={styles.iconBtn}>
          {speaking ? (
            <Feather name="volume-x" size={20} color={colors.primary} />
          ) : (
            <Feather name="volume-2" size={20} color={colors.mutedForeground} />
          )}
        </TouchableOpacity>
        <TouchableOpacity onPress={handleFavorite} style={styles.iconBtn}>
          <Feather
            name="heart"
            size={22}
            color={favorited ? colors.destructive : colors.mutedForeground}
          />
        </TouchableOpacity>
        <TouchableOpacity onPress={() => void handleShare()} style={styles.iconBtn}>
          <Feather name="share-2" size={20} color={colors.mutedForeground} />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.content}>
          {/* Hero Card */}
          <View style={[styles.heroCard, { backgroundColor: colors.primary + "12", borderColor: colors.primary + "25" }]}>
            <View style={styles.heroTop}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.medicineName, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>
                  {medicine.name}
                </Text>
                {medicine.generic_name !== "Information not available" && (
                  <Text style={[styles.genericName, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
                    {medicine.generic_name}
                  </Text>
                )}
                {medicine.brand_name !== "Information not available" && (
                  <Text style={[styles.brandName, { color: colors.primary, fontFamily: "Inter_500Medium" }]}>
                    {medicine.brand_name}
                  </Text>
                )}
              </View>
              <View style={styles.badges}>
                {medicine.prescription_required ? (
                  <Badge label="Rx Required" color={colors.destructive} bgColor={colors.destructive + "15"} />
                ) : (
                  <Badge label="OTC" color={colors.accent} bgColor={colors.accent + "15"} />
                )}
              </View>
            </View>
            {medicine.summary && (
              <Text style={[styles.summary, { color: colors.foreground, fontFamily: "Inter_400Regular" }]}>
                {medicine.summary}
              </Text>
            )}
          </View>

          {/* AI Explanation */}
          <SectionCard title="AI Explanation" icon="zap" iconColor="#8B5CF6" collapsible defaultExpanded>
            {/* Voice indicator */}
            {speaking && (
              <View style={[styles.speakingBanner, { backgroundColor: colors.primary + "15", borderColor: colors.primary + "30" }]}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={[styles.speakingText, { color: colors.primary, fontFamily: "Inter_500Medium" }]}>
                  Speaking in {langLabel(lang)}… tap 🔊 to stop
                </Text>
              </View>
            )}
            {/* 3-way Language Toggle */}
            <View style={styles.langToggle}>
              {(["en", "hi", "gu"] as Lang[]).map((l) => (
                <TouchableOpacity
                  key={l}
                  style={[
                    styles.langBtn,
                    lang === l && { backgroundColor: l === "gu" ? "#10B981" : l === "hi" ? colors.accent : colors.primary },
                  ]}
                  onPress={() => { setLang(l); void Speech.stop(); speakingRef.current = false; setSpeaking(false); }}
                >
                  <Text style={[
                    styles.langBtnText,
                    { color: lang !== l ? colors.mutedForeground : "#fff", fontFamily: "Inter_500Medium" },
                  ]}>
                    {langLabel(l)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={[styles.explanationText, { color: colors.foreground, fontFamily: "Inter_400Regular" }]}>
              {explanationText()}
            </Text>
            {medicine.important_precautions && medicine.important_precautions.length > 0 && (
              <View style={{ marginTop: 12 }}>
                <Text style={[styles.precautionLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>
                  Important Precautions
                </Text>
                <BulletList items={medicine.important_precautions} color="#8B5CF6" />
              </View>
            )}
          </SectionCard>

          {/* Uses & Benefits */}
          <SectionCard title="Uses & Benefits" icon="check-circle" iconColor={colors.accent} collapsible defaultExpanded>
            <BulletList items={medicine.uses} color={colors.accent} />
            {medicine.advantages && medicine.advantages.length > 0 && (
              <View style={{ marginTop: 12 }}>
                <Text style={[styles.subSectionLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>
                  Advantages
                </Text>
                <BulletList items={medicine.advantages} color={colors.primary} />
              </View>
            )}
          </SectionCard>

          {/* How it Works */}
          {medicine.how_it_works && medicine.how_it_works !== "Information not available" && (
            <SectionCard title="How It Works" icon="cpu" iconColor="#0EA5E9" collapsible defaultExpanded>
              <Text style={[styles.explanationText, { color: colors.foreground, fontFamily: "Inter_400Regular" }]}>
                {medicine.how_it_works}
              </Text>
              {medicine.who_should_take && (
                <InfoRow label="Who Should Take" value={medicine.who_should_take} />
              )}
              {medicine.who_should_avoid && (
                <InfoRow label="Who Should Avoid" value={medicine.who_should_avoid} valueColor={colors.destructive} />
              )}
            </SectionCard>
          )}

          {/* Dosage */}
          <SectionCard title="Dosage Information" icon="thermometer" iconColor={colors.primary} collapsible>
            <InfoRow label="General Dosage" value={medicine.dosage} />
            <InfoRow label="Adult Dosage" value={medicine.adult_dosage} />
            <InfoRow label="Child Dosage" value={medicine.child_dosage} />
            <InfoRow label="Elderly Dosage" value={medicine.elderly_dosage} />
            <InfoRow label="Food Timing" value={medicine.food_timing} />
            <InfoRow label="Best Time" value={medicine.morning_afternoon_night} />
            <InfoRow label="Missed Dose" value={medicine.missed_dose} />
            <InfoRow label="Overdose" value={medicine.overdose} valueColor={colors.destructive} />
          </SectionCard>

          {/* Side Effects & Warnings */}
          <SectionCard title="Side Effects & Warnings" icon="alert-triangle" iconColor={colors.destructive} collapsible>
            {medicine.side_effects && medicine.side_effects.length > 0 && (
              <View style={{ marginBottom: 12 }}>
                <Text style={[styles.subSectionLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>
                  Side Effects
                </Text>
                <BulletList items={medicine.side_effects} color={colors.destructive} />
              </View>
            )}
            {medicine.warnings && medicine.warnings.length > 0 && (
              <View>
                <Text style={[styles.subSectionLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>
                  Warnings
                </Text>
                <BulletList items={medicine.warnings} color="#F59E0B" />
              </View>
            )}
          </SectionCard>

          {/* Special Populations */}
          <SectionCard title="Special Populations" icon="users" iconColor="#8B5CF6" collapsible>
            <InfoRow label="Pregnancy" value={medicine.pregnancy} />
            <InfoRow label="Breastfeeding" value={medicine.breastfeeding} />
            <InfoRow label="Kidney Disease" value={medicine.kidney_warning} />
            <InfoRow label="Liver Disease" value={medicine.liver_warning} />
            <InfoRow label="Heart Disease" value={medicine.heart_warning} />
          </SectionCard>

          {/* Drug Interactions */}
          <SectionCard title="Drug Interactions" icon="link" iconColor="#F59E0B" collapsible>
            {medicine.drug_interaction && medicine.drug_interaction.length > 0 ? (
              <BulletList items={medicine.drug_interaction} color="#F59E0B" />
            ) : null}
            <InfoRow label="Alcohol" value={medicine.alcohol_interaction} />
            <InfoRow label="Food" value={medicine.food_interaction} />
          </SectionCard>

          {/* Storage */}
          <SectionCard title="Storage & Prescription" icon="package" iconColor={colors.accent} collapsible>
            <InfoRow label="Storage" value={medicine.storage} />
            <InfoRow
              label="Prescription Required"
              value={medicine.prescription_required ? "Yes – Doctor's prescription needed" : "No – Available over the counter"}
              valueColor={medicine.prescription_required ? colors.destructive : colors.accent}
            />
          </SectionCard>

          {/* Compare Button */}
          <TouchableOpacity
            style={[styles.compareBtn, { backgroundColor: colors.secondary, borderColor: colors.border }]}
            onPress={() => router.push("/compare")}
            activeOpacity={0.8}
          >
            <Feather name="columns" size={18} color={colors.foreground} />
            <Text style={[styles.compareBtnText, { color: colors.foreground, fontFamily: "Inter_500Medium" }]}>
              Compare with another medicine
            </Text>
            <Feather name="arrow-right" size={16} color={colors.mutedForeground} />
          </TouchableOpacity>

          {/* Drug Interaction Button */}
          <TouchableOpacity
            style={[styles.compareBtn, { backgroundColor: "#8B5CF6" + "10", borderColor: "#8B5CF6" + "30" }]}
            onPress={() => router.push("/interaction")}
            activeOpacity={0.8}
          >
            <Feather name="link" size={18} color="#8B5CF6" />
            <Text style={[styles.compareBtnText, { color: "#8B5CF6", fontFamily: "Inter_500Medium" }]}>
              Check drug interactions
            </Text>
            <Feather name="arrow-right" size={16} color="#8B5CF6" />
          </TouchableOpacity>

          {/* My Notes */}
          <SectionCard title="My Notes" icon="edit-3" iconColor="#F59E0B" collapsible>
            <TextInput
              style={[
                styles.noteInput,
                {
                  color: colors.foreground,
                  backgroundColor: colors.secondary,
                  borderColor: colors.border,
                  fontFamily: "Inter_400Regular",
                },
              ]}
              multiline
              numberOfLines={4}
              value={note}
              onChangeText={(t) => { setNote(t); setNoteSaved(false); }}
              onBlur={() => void handleSaveNote(note)}
              placeholder="Add your personal notes about this medicine…"
              placeholderTextColor={colors.mutedForeground}
            />
            {noteSaved && (
              <Text style={[styles.noteSavedText, { color: colors.accent, fontFamily: "Inter_400Regular" }]}>
                ✓ Note saved
              </Text>
            )}
          </SectionCard>

          <DisclaimerBanner text={medicine.disclaimer} />

          <View style={{ height: Platform.OS === "web" ? 34 : insets.bottom + 40 }} />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { alignItems: "center", justifyContent: "center", gap: 16, padding: 40 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 0.5,
  },
  backBtnSmall: { padding: 6, marginRight: 8 },
  headerTitle: { flex: 1, fontSize: 17 },
  iconBtn: { padding: 6, marginLeft: 4 },
  content: { padding: 16 },
  heroCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
    marginBottom: 16,
  },
  heroTop: { flexDirection: "row", marginBottom: 12 },
  medicineName: { fontSize: 24, marginBottom: 4 },
  genericName: { fontSize: 14, marginBottom: 4 },
  brandName: { fontSize: 14 },
  badges: { gap: 6, alignItems: "flex-end" },
  summary: { fontSize: 14, lineHeight: 21 },
  speakingBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 12,
  },
  speakingText: { fontSize: 13, flex: 1 },
  langToggle: { flexDirection: "row", gap: 6, marginBottom: 14, flexWrap: "wrap" },
  langBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
  },
  langBtnText: { fontSize: 13 },
  explanationText: { fontSize: 14, lineHeight: 22 },
  subSectionLabel: { fontSize: 12, marginBottom: 8, textTransform: "uppercase", letterSpacing: 0.5 },
  precautionLabel: { fontSize: 12, marginBottom: 8, textTransform: "uppercase", letterSpacing: 0.5 },
  compareBtn: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 10,
    marginBottom: 16,
  },
  compareBtnText: { flex: 1, fontSize: 15 },
  errorText: { fontSize: 16, textAlign: "center" },
  backBtn: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  noteInput: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    minHeight: 90,
    fontSize: 14,
    textAlignVertical: "top",
    lineHeight: 20,
  },
  noteSavedText: { fontSize: 12, marginTop: 6, textAlign: "right" },
});
