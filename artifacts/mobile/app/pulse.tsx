import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator, Animated, Easing, Platform, ScrollView,
  StyleSheet, Text, TouchableOpacity, View,
} from "react-native";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { CameraView, useCameraPermissions } from "expo-camera";
import Svg, { Polyline } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { Buffer } from "buffer";
import jpeg from "jpeg-js";
import { useColors } from "@/hooks/useColors";
import { detectPulse, type PulseResult, type PulseSample } from "@/utils/pulseSignal";
import {
  addPulseReading, getPulseReadings, saveWellnessCheckin, getWellnessCheckins,
  type PulseReading, type WellnessCheckin,
} from "@/services/storage";
import { apiWellnessInsight, RateLimitError, type WellnessInsight } from "@/services/api";

const MEASURE_DURATION_MS = 20000;
const SAMPLE_INTERVAL_MS = 130;

function sleep(ms: number) {
  return new Promise<void>((r) => setTimeout(r, ms));
}

function computeAverageRed(base64: string): number {
  try {
    const buf = Buffer.from(base64, "base64");
    const raw = jpeg.decode(buf, { useTArray: true });
    const data = raw.data;
    const pixelCount = raw.width * raw.height;
    const step = Math.max(1, Math.floor(pixelCount / 1500));
    let sum = 0;
    let count = 0;
    for (let i = 0; i < data.length; i += 4 * step) {
      sum += data[i];
      count++;
    }
    return count > 0 ? sum / count : 0;
  } catch {
    return 0;
  }
}

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

type Phase = "idle" | "measuring" | "result" | "weak-signal";

function calmLabel(score: number): { label: string; color: string } {
  if (score >= 70) return { label: "Calm", color: "#10B981" };
  if (score >= 40) return { label: "Moderate", color: "#F59E0B" };
  return { label: "Elevated Stress", color: "#EF4444" };
}

export default function PulseScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const [permission, requestPermission] = useCameraPermissions();

  const [phase, setPhase] = useState<Phase>("idle");
  const [progress, setProgress] = useState(0);
  const [wave, setWave] = useState<number[]>([]);
  const [result, setResult] = useState<PulseResult | null>(null);
  const [history, setHistory] = useState<PulseReading[]>([]);
  const [checkin, setCheckin] = useState<WellnessCheckin | null>(null);
  const [insight, setInsight] = useState<WellnessInsight | null>(null);
  const [insightLoading, setInsightLoading] = useState(false);
  const [insightError, setInsightError] = useState<string | null>(null);

  const cameraRef = useRef<CameraView>(null);
  const samplesRef = useRef<PulseSample[]>([]);
  const measuringRef = useRef(false);
  const pulseAnim = useRef(new Animated.Value(1)).current;

  const loadHistory = useCallback(async () => {
    const [readings, checkins] = await Promise.all([getPulseReadings(), getWellnessCheckins()]);
    setHistory(readings);
    setCheckin(checkins.find((c) => c.date === todayStr()) ?? null);
  }, []);

  useEffect(() => { loadHistory(); }, [loadHistory]);

  useEffect(() => {
    if (phase === "measuring") {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.25, duration: 420, easing: Easing.out(Easing.ease), useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 420, easing: Easing.in(Easing.ease), useNativeDriver: true }),
        ]),
      );
      loop.start();
      return () => loop.stop();
    }
    return undefined;
  }, [phase, pulseAnim]);

  const stopMeasuring = () => {
    measuringRef.current = false;
  };

  const startMeasuring = async () => {
    if (!permission?.granted) {
      const res = await requestPermission();
      if (!res.granted) return;
    }

    samplesRef.current = [];
    setWave([]);
    setResult(null);
    setProgress(0);
    setPhase("measuring");
    measuringRef.current = true;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    const startTime = Date.now();
    // Give the camera a moment to warm up / adjust exposure with the torch on.
    await sleep(600);

    while (measuringRef.current && Date.now() - startTime < MEASURE_DURATION_MS) {
      try {
        const photo = await cameraRef.current?.takePictureAsync({
          quality: 0.15,
          base64: true,
          skipProcessing: true,
        });
        if (photo?.base64) {
          const avg = computeAverageRed(photo.base64);
          samplesRef.current.push({ t: Date.now(), value: avg });
          setWave((prev) => [...prev.slice(-80), avg]);
        }
      } catch {
        // Skip a bad frame and keep going.
      }
      setProgress(Math.min(1, (Date.now() - startTime) / MEASURE_DURATION_MS));
      await sleep(SAMPLE_INTERVAL_MS);
    }

    measuringRef.current = false;
    const detected = detectPulse(samplesRef.current);
    if (!detected) {
      setPhase("weak-signal");
      return;
    }
    setResult(detected);
    setPhase("result");
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const saveReading = async () => {
    if (!result) return;
    const reading: PulseReading = {
      id: Date.now().toString(),
      bpm: result.bpm,
      hrvRmssd: result.hrvRmssd,
      stressScore: result.stressScore,
      confidence: result.confidence,
      date: todayStr(),
      timestamp: Date.now(),
    };
    const updated = await addPulseReading(reading);
    setHistory(updated);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setPhase("idle");
  };

  const setTodayCheckin = async (field: keyof Omit<WellnessCheckin, "date">, value: string) => {
    const updated: WellnessCheckin = { date: todayStr(), ...checkin, [field]: value };
    await saveWellnessCheckin(updated);
    setCheckin(updated);
  };

  const fetchInsight = async () => {
    if (history.length === 0) return;
    setInsightLoading(true);
    setInsightError(null);
    setInsight(null);
    try {
      const checkins = await getWellnessCheckins();
      const checkinByDate = new Map(checkins.map((c) => [c.date, c]));
      const recent = history.slice(0, 10).map((r) => {
        const c = checkinByDate.get(r.date);
        return {
          date: r.date, bpm: r.bpm, hrvRmssd: r.hrvRmssd, stressScore: r.stressScore,
          sleep: c?.sleep, stress: c?.stress, activity: c?.activity,
        };
      });
      const result = await apiWellnessInsight(recent);
      setInsight(result);
    } catch (err) {
      if (err instanceof RateLimitError) setInsightError(`Too many requests. Try again in ${err.retryAfter}s.`);
      else setInsightError(err instanceof Error ? err.message : "Could not load insight.");
    } finally {
      setInsightLoading(false);
    }
  };

  const waveMax = Math.max(1, ...wave.map((v) => Math.abs(v - (wave[0] ?? 0))));
  const waveDisplay = wave.map((v) => v - (wave[0] ?? 0));

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 8, backgroundColor: colors.background, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>Pulse & Wellness</Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
        {phase === "idle" && (
          <>
            <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.cardTitle, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>💓 Measure Your Pulse</Text>
              <Text style={[styles.cardText, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
                Gently place your fingertip over the rear camera and flash, covering both completely. Hold still for 20 seconds.
              </Text>
              <TouchableOpacity onPress={() => void startMeasuring()} style={[styles.primaryBtn, { backgroundColor: colors.primary }]}>
                <Feather name="heart" size={18} color="#fff" />
                <Text style={[styles.primaryBtnText, { fontFamily: "Inter_600SemiBold" }]}>Start Measuring</Text>
              </TouchableOpacity>
              <Text style={[styles.disclaimer, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
                Wellness estimate only — not a medical device or diagnosis.
              </Text>
            </View>

            <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.cardTitle, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>Today's Check-in</Text>
              <CheckinRow label="Sleep" options={["poor", "okay", "good"]} value={checkin?.sleep} onSelect={(v) => void setTodayCheckin("sleep", v)} colors={colors} />
              <CheckinRow label="Stress" options={["low", "medium", "high"]} value={checkin?.stress} onSelect={(v) => void setTodayCheckin("stress", v)} colors={colors} />
              <CheckinRow label="Activity" options={["none", "light", "active"]} value={checkin?.activity} onSelect={(v) => void setTodayCheckin("activity", v)} colors={colors} />
            </View>

            {history.length > 0 && (
              <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={styles.rowBetween}>
                  <Text style={[styles.cardTitle, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>Recent Readings</Text>
                  <TouchableOpacity onPress={() => void fetchInsight()} disabled={insightLoading}>
                    <Text style={[styles.linkText, { color: colors.primary, fontFamily: "Inter_600SemiBold" }]}>
                      {insightLoading ? "Analyzing…" : "AI Insight"}
                    </Text>
                  </TouchableOpacity>
                </View>

                {history.slice(0, 5).map((r) => {
                  const calm = calmLabel(r.stressScore);
                  return (
                    <View key={r.id} style={[styles.historyRow, { borderBottomColor: colors.border }]}>
                      <Text style={[styles.historyDate, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>{r.date}</Text>
                      <Text style={[styles.historyBpm, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>{r.bpm} bpm</Text>
                      <View style={[styles.calmPill, { backgroundColor: calm.color + "20" }]}>
                        <Text style={[styles.calmPillText, { color: calm.color, fontFamily: "Inter_500Medium" }]}>{calm.label}</Text>
                      </View>
                    </View>
                  );
                })}

                {insightLoading && <ActivityIndicator color={colors.primary} style={{ marginTop: 10 }} />}

                {insightError && (
                  <Text style={[styles.errorText, { color: "#EF4444", fontFamily: "Inter_400Regular" }]}>{insightError}</Text>
                )}

                {insight && (
                  <View style={[styles.insightBox, { backgroundColor: colors.primary + "12", borderColor: colors.primary + "30" }]}>
                    <Text style={[styles.insightSummary, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>{insight.summary}</Text>
                    <Text style={[styles.insightText, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>{insight.insight}</Text>
                    {insight.tips.map((tip, idx) => (
                      <Text key={idx} style={[styles.insightTip, { color: colors.foreground, fontFamily: "Inter_400Regular" }]}>• {tip}</Text>
                    ))}
                    {insight.see_doctor_note ? (
                      <Text style={[styles.insightDoctorNote, { color: "#F59E0B", fontFamily: "Inter_500Medium" }]}>⚕️ {insight.see_doctor_note}</Text>
                    ) : null}
                    <Text style={[styles.disclaimer, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>{insight.disclaimer}</Text>
                  </View>
                )}
              </View>
            )}
          </>
        )}

        {phase === "measuring" && (
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, alignItems: "center" }]}>
            <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
              <Feather name="heart" size={56} color="#EF4444" />
            </Animated.View>
            <Text style={[styles.measuringText, { color: colors.foreground, fontFamily: "Inter_500Medium" }]}>Hold still… detecting your pulse</Text>

            <View style={styles.waveWrap}>
              <Svg width="100%" height={80} viewBox="0 0 300 80" preserveAspectRatio="none">
                <Polyline
                  points={waveDisplay
                    .map((v, i) => `${(i / Math.max(1, waveDisplay.length - 1)) * 300},${40 - (v / waveMax) * 35}`)
                    .join(" ")}
                  fill="none"
                  stroke="#EF4444"
                  strokeWidth={2}
                />
              </Svg>
            </View>

            <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
              <View style={[styles.progressFill, { width: `${progress * 100}%`, backgroundColor: colors.primary }]} />
            </View>

            <TouchableOpacity onPress={stopMeasuring} style={[styles.secondaryBtn, { borderColor: colors.border }]}>
              <Text style={[styles.secondaryBtnText, { color: colors.foreground, fontFamily: "Inter_500Medium" }]}>Cancel</Text>
            </TouchableOpacity>

            {/* Small, functional camera view — not meant to be watched, just needs to be mounted */}
            <View style={styles.hiddenCamera}>
              <CameraView ref={cameraRef} style={StyleSheet.absoluteFill} facing="back" enableTorch mode="picture" />
            </View>
          </View>
        )}

        {phase === "weak-signal" && (
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, alignItems: "center" }]}>
            <Feather name="alert-circle" size={40} color="#F59E0B" />
            <Text style={[styles.cardTitle, { color: colors.foreground, fontFamily: "Inter_700Bold", marginTop: 10 }]}>Signal too weak</Text>
            <Text style={[styles.cardText, { color: colors.mutedForeground, fontFamily: "Inter_400Regular", textAlign: "center" }]}>
              Make sure your fingertip fully covers both the camera and the flash, press gently (not too hard), and stay still.
            </Text>
            <TouchableOpacity onPress={() => void startMeasuring()} style={[styles.primaryBtn, { backgroundColor: colors.primary }]}>
              <Text style={[styles.primaryBtnText, { fontFamily: "Inter_600SemiBold" }]}>Try Again</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setPhase("idle")} style={styles.linkBtn}>
              <Text style={[styles.linkText, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>Cancel</Text>
            </TouchableOpacity>
          </View>
        )}

        {phase === "result" && result && (
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, alignItems: "center" }]}>
            <Text style={[styles.bigBpm, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>{result.bpm}</Text>
            <Text style={[styles.bigBpmLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>beats per minute</Text>

            <View style={styles.resultRow}>
              <View style={styles.resultStat}>
                <Text style={[styles.resultStatValue, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>{result.hrvRmssd} ms</Text>
                <Text style={[styles.resultStatLabel, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>HRV</Text>
              </View>
              <View style={styles.resultStat}>
                <Text style={[styles.resultStatValue, { color: calmLabel(result.stressScore).color, fontFamily: "Inter_600SemiBold" }]}>{calmLabel(result.stressScore).label}</Text>
                <Text style={[styles.resultStatLabel, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>Calm Score {result.stressScore}/100</Text>
              </View>
              <View style={styles.resultStat}>
                <Text style={[styles.resultStatValue, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>{result.confidence}</Text>
                <Text style={[styles.resultStatLabel, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>Confidence</Text>
              </View>
            </View>

            <TouchableOpacity onPress={() => void saveReading()} style={[styles.primaryBtn, { backgroundColor: colors.primary }]}>
              <Text style={[styles.primaryBtnText, { fontFamily: "Inter_600SemiBold" }]}>Save Reading</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => void startMeasuring()} style={styles.linkBtn}>
              <Text style={[styles.linkText, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>Measure Again</Text>
            </TouchableOpacity>
            <Text style={[styles.disclaimer, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
              Wellness estimate only — not a medical device or diagnosis.
            </Text>
          </View>
        )}

        <View style={{ height: insets.bottom + 24 }} />
      </ScrollView>
    </View>
  );
}

function CheckinRow({
  label, options, value, onSelect, colors,
}: {
  label: string; options: string[]; value?: string; onSelect: (v: string) => void; colors: ReturnType<typeof useColors>;
}) {
  return (
    <View style={styles.checkinRow}>
      <Text style={[styles.checkinLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>{label}</Text>
      <View style={styles.checkinOptions}>
        {options.map((opt) => (
          <TouchableOpacity
            key={opt}
            onPress={() => onSelect(opt)}
            style={[
              styles.checkinChip,
              { borderColor: colors.border, backgroundColor: value === opt ? colors.primary : "transparent" },
            ]}
          >
            <Text style={[styles.checkinChipText, { color: value === opt ? "#fff" : colors.foreground, fontFamily: "Inter_500Medium" }]}>
              {opt}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 0.5, gap: 12 },
  backBtn: { padding: 6 },
  title: { flex: 1, fontSize: 20 },
  body: { padding: 16, gap: 14 },
  card: { borderRadius: 18, borderWidth: 1, padding: 18, gap: 10 },
  cardTitle: { fontSize: 17 },
  cardText: { fontSize: 14, lineHeight: 20 },
  primaryBtn: { flexDirection: "row", gap: 8, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 20, alignItems: "center", justifyContent: "center", marginTop: 6 },
  primaryBtnText: { color: "#fff", fontSize: 15 },
  secondaryBtn: { borderRadius: 14, borderWidth: 1, paddingVertical: 12, paddingHorizontal: 20, marginTop: 8 },
  secondaryBtnText: { fontSize: 14 },
  linkBtn: { marginTop: 10, alignSelf: "center" },
  linkText: { fontSize: 13 },
  disclaimer: { fontSize: 11, lineHeight: 16, marginTop: 4 },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  historyRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderBottomWidth: 0.5 },
  historyDate: { fontSize: 12, flex: 1 },
  historyBpm: { fontSize: 14 },
  calmPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  calmPillText: { fontSize: 11 },
  errorText: { fontSize: 13, marginTop: 6 },
  insightBox: { borderRadius: 14, borderWidth: 1, padding: 14, marginTop: 8, gap: 6 },
  insightSummary: { fontSize: 14 },
  insightText: { fontSize: 13, lineHeight: 19 },
  insightTip: { fontSize: 13, lineHeight: 19 },
  insightDoctorNote: { fontSize: 12, lineHeight: 17, marginTop: 4 },
  measuringText: { fontSize: 15, marginTop: 12 },
  waveWrap: { width: "100%", height: 80, marginTop: 14 },
  progressTrack: { width: "100%", height: 6, borderRadius: 3, marginTop: 16, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 3 },
  hiddenCamera: { position: "absolute", width: 2, height: 2, opacity: 0.01, overflow: "hidden" },
  bigBpm: { fontSize: 56 },
  bigBpmLabel: { fontSize: 14, marginTop: -6 },
  resultRow: { flexDirection: "row", justifyContent: "space-around", width: "100%", marginTop: 16 },
  resultStat: { alignItems: "center", gap: 2 },
  resultStatValue: { fontSize: 16 },
  resultStatLabel: { fontSize: 11, textAlign: "center" },
  checkinRow: { gap: 8 },
  checkinLabel: { fontSize: 13 },
  checkinOptions: { flexDirection: "row", gap: 8 },
  checkinChip: { flex: 1, borderWidth: 1, borderRadius: 10, paddingVertical: 8, alignItems: "center" },
  checkinChipText: { fontSize: 12, textTransform: "capitalize" },
});
