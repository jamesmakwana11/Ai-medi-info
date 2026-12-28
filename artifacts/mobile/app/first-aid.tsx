import React, { useState } from "react";
import {
  Linking, Platform, ScrollView, StyleSheet,
  Text, TouchableOpacity, View,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";

interface EmergencyGuide {
  id: string; emoji: string; title: string; severity: "critical" | "high" | "moderate";
  symptoms: string[]; steps: string[]; doNot: string[]; callAmbulance: boolean;
}

const GUIDES: EmergencyGuide[] = [
  {
    id: "heart", emoji: "❤️", title: "Heart Attack", severity: "critical", callAmbulance: true,
    symptoms: ["Chest pain or pressure", "Pain spreading to arm, jaw, back", "Shortness of breath", "Sweating, nausea"],
    steps: [
      "Call 108 (ambulance) IMMEDIATELY",
      "Have the person sit or lie down in a comfortable position",
      "Loosen tight clothing around neck and chest",
      "Give Aspirin 325mg to chew (if not allergic and conscious)",
      "If unconscious and not breathing, start CPR",
      "Keep them calm and still until ambulance arrives",
    ],
    doNot: ["Do NOT leave them alone", "Do NOT give food or water", "Do NOT let them drive themselves"],
  },
  {
    id: "choking", emoji: "😮‍💨", title: "Choking", severity: "critical", callAmbulance: true,
    symptoms: ["Cannot speak, cough, or breathe", "Hands around throat (universal sign)", "Face turning blue/red", "High-pitched sound when breathing"],
    steps: [
      "Ask 'Are you choking?' — if yes, act immediately",
      "Bend person forward at waist",
      "Give 5 firm back blows between shoulder blades with heel of hand",
      "If object doesn't dislodge, perform Heimlich: stand behind, fist above navel, thrust inward and upward 5 times",
      "Alternate 5 back blows + 5 abdominal thrusts",
      "Call 108 if object doesn't come out in 1 minute",
      "If person becomes unconscious, start CPR",
    ],
    doNot: ["Do NOT do blind finger sweeps", "Do NOT slap on back if mild cough — encourage them to cough"],
  },
  {
    id: "burns", emoji: "🔥", title: "Burns", severity: "high", callAmbulance: false,
    symptoms: ["Redness, pain, blistering", "Swelling of affected area", "For severe burns: white/charred skin"],
    steps: [
      "Cool the burn under cool (not cold/ice) running water for 20 minutes",
      "Remove jewelry and clothing near burn area (if not stuck)",
      "Cover with a sterile non-fluffy bandage or clean cloth",
      "Give over-the-counter pain relief (Paracetamol/Ibuprofen)",
      "Go to hospital for burns larger than palm, on face/hands/genitals, or chemical/electrical burns",
    ],
    doNot: ["Do NOT use ice, butter, toothpaste, or oil", "Do NOT burst blisters", "Do NOT remove burnt clothing if stuck"],
  },
  {
    id: "bleeding", emoji: "🩸", title: "Severe Bleeding", severity: "critical", callAmbulance: true,
    symptoms: ["Heavy continuous bleeding", "Blood soaking through cloth"],
    steps: [
      "Apply firm, direct pressure with a clean cloth or bandage",
      "Keep pressing — do NOT lift to check; add more layers if needed",
      "Elevate the injured area above the heart if possible",
      "Do NOT remove embedded objects — bandage around them",
      "Call 108 for severe wounds or if bleeding doesn't slow in 10 minutes",
      "Keep patient lying down and warm for shock prevention",
    ],
    doNot: ["Do NOT use tourniquet unless life is at risk", "Do NOT remove the cloth — add more on top"],
  },
  {
    id: "fracture", emoji: "🦴", title: "Fracture / Broken Bone", severity: "high", callAmbulance: false,
    symptoms: ["Severe pain at injury site", "Swelling and bruising", "Abnormal shape/position of limb", "Cannot move the area normally"],
    steps: [
      "Keep the person still and calm",
      "Immobilize the injured limb — do NOT try to straighten it",
      "Use a splint (rolled newspaper, stick) padded with cloth",
      "Apply ice pack wrapped in cloth to reduce swelling",
      "Elevate if possible",
      "Go to hospital for X-ray immediately",
      "Call 108 if open fracture (bone visible) or suspected spine/hip/pelvis fracture",
    ],
    doNot: ["Do NOT try to realign bone", "Do NOT move person if spine injury suspected"],
  },
  {
    id: "seizure", emoji: "⚡", title: "Seizure / Fits", severity: "high", callAmbulance: true,
    symptoms: ["Sudden fall, unconsciousness", "Rhythmic jerking movements", "Stiffening of body", "Confusion after episode"],
    steps: [
      "Stay calm — most seizures stop in 1-3 minutes",
      "Clear the area of dangerous objects",
      "Place person on their side (recovery position) to prevent choking",
      "Cushion their head with something soft",
      "Do NOT restrain — let the seizure happen",
      "Time the seizure",
      "Call 108 if: first seizure, lasts >5 minutes, no recovery, or injury occurred",
    ],
    doNot: ["Do NOT put anything in their mouth", "Do NOT hold them down", "Do NOT give water during seizure"],
  },
  {
    id: "fainting", emoji: "😵", title: "Fainting / Loss of Consciousness", severity: "moderate", callAmbulance: false,
    symptoms: ["Sudden collapse", "Pale/clammy skin", "Brief unconsciousness (< 1 minute)"],
    steps: [
      "Lay person flat on their back",
      "Raise their legs 12–18 inches above heart level",
      "Loosen tight clothing",
      "Fan the person and keep them cool",
      "Do NOT give anything by mouth until fully conscious",
      "Person should recover in 1-2 minutes",
      "Call 108 if: does not wake up, chest pain before fainting, or repeated fainting",
    ],
    doNot: ["Do NOT prop them up sitting", "Do NOT slap or splash cold water on face if unconscious"],
  },
  {
    id: "allergic", emoji: "🐝", title: "Severe Allergic Reaction (Anaphylaxis)", severity: "critical", callAmbulance: true,
    symptoms: ["Swelling of face/lips/throat", "Difficulty breathing/wheezing", "Rash/hives spreading fast", "Drop in blood pressure, dizziness"],
    steps: [
      "Call 108 IMMEDIATELY — anaphylaxis is life-threatening",
      "Use epinephrine auto-injector (EpiPen) if available — inject in outer thigh",
      "Lay person flat with legs raised (unless breathing difficulty — then sit up)",
      "A second EpiPen dose can be given after 5-15 minutes if symptoms continue",
      "Give antihistamine (Cetirizine) as secondary treatment only",
      "Stay with patient until ambulance arrives",
    ],
    doNot: ["Do NOT have them stand up", "Do NOT give oral medication if they cannot swallow safely"],
  },
  {
    id: "stroke", emoji: "🧠", title: "Stroke", severity: "critical", callAmbulance: true,
    symptoms: ["Sudden face drooping (one side)", "Arm weakness", "Speech difficulty", "Sudden severe headache", "Vision problems"],
    steps: [
      "Use FAST test: Face drooping? Arm weak? Speech slurred? Time to call 108!",
      "Call 108 IMMEDIATELY — every minute matters",
      "Note exact time symptoms started",
      "Lay person comfortably — do NOT give food/water",
      "Do NOT give Aspirin for stroke (different from heart attack)",
      "Keep them calm and note symptoms for doctors",
    ],
    doNot: ["Do NOT give Aspirin (may worsen bleeding stroke)", "Do NOT let them sleep it off — time is critical"],
  },
  {
    id: "heatstroke", emoji: "☀️", title: "Heat Stroke / Sunstroke", severity: "critical", callAmbulance: true,
    symptoms: ["Body temperature > 40°C", "Hot dry skin (not sweating)", "Rapid pulse", "Confusion, loss of consciousness"],
    steps: [
      "Move person to cool/shaded area immediately",
      "Call 108",
      "Remove excess clothing",
      "Apply cool water to skin — especially neck, armpits, groin",
      "Fan vigorously to increase evaporation",
      "Give cool water to drink if conscious and able to swallow",
      "Place ice packs at neck, armpits, and groin",
    ],
    doNot: ["Do NOT give Aspirin or Paracetamol (ineffective for heat stroke)", "Do NOT use ice-cold water immersion (risk of shock)"],
  },
];

const SEV_COLOR = { critical: "#EF4444", high: "#F59E0B", moderate: "#0EA5E9" };
const SEV_LABEL = { critical: "CRITICAL", high: "HIGH", moderate: "MODERATE" };

export default function FirstAidScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [selected, setSelected] = useState<EmergencyGuide | null>(null);
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  if (selected) {
    const sc = SEV_COLOR[selected.severity];
    return (
      <ScrollView style={[styles.root, { backgroundColor: colors.background }]} contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <View style={{ height: topPad + 8 }} />
        <TouchableOpacity onPress={() => setSelected(null)} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
          <Text style={[{ color: colors.mutedForeground, fontFamily: "Inter_500Medium", fontSize: 15 }]}>All Guides</Text>
        </TouchableOpacity>

        <View style={[styles.guideHeader, { backgroundColor: sc + "12", borderColor: sc + "30" }]}>
          <Text style={styles.guideEmoji}>{selected.emoji}</Text>
          <View>
            <Text style={[styles.guideTitle, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>{selected.title}</Text>
            <View style={[styles.sevBadge, { backgroundColor: sc }]}>
              <Text style={styles.sevText}>{SEV_LABEL[selected.severity]}</Text>
            </View>
          </View>
        </View>

        {selected.callAmbulance && (
          <TouchableOpacity onPress={() => Linking.openURL("tel:108")} style={styles.callBtn}>
            <Feather name="phone" size={20} color="#fff" />
            <Text style={[styles.callBtnText, { fontFamily: "Inter_700Bold" }]}>Call 108 — Ambulance</Text>
          </TouchableOpacity>
        )}

        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>⚠️ Recognize the Signs</Text>
          {selected.symptoms.map((s, i) => (
            <View key={i} style={styles.listItem}>
              <View style={[styles.bullet, { backgroundColor: sc }]} />
              <Text style={[styles.listText, { color: colors.foreground, fontFamily: "Inter_400Regular" }]}>{s}</Text>
            </View>
          ))}
        </View>

        <View style={[styles.section, { backgroundColor: "#10B98110", borderColor: "#10B98130" }]}>
          <Text style={[styles.sectionTitle, { color: "#10B981", fontFamily: "Inter_600SemiBold" }]}>✅ What To Do — Step by Step</Text>
          {selected.steps.map((s, i) => (
            <View key={i} style={styles.stepItem}>
              <View style={[styles.stepNum, { backgroundColor: "#10B981" }]}>
                <Text style={styles.stepNumText}>{i + 1}</Text>
              </View>
              <Text style={[styles.listText, { color: colors.foreground, fontFamily: "Inter_400Regular", flex: 1 }]}>{s}</Text>
            </View>
          ))}
        </View>

        <View style={[styles.section, { backgroundColor: "#EF444410", borderColor: "#EF444430" }]}>
          <Text style={[styles.sectionTitle, { color: "#EF4444", fontFamily: "Inter_600SemiBold" }]}>🚫 Do NOT</Text>
          {selected.doNot.map((d, i) => (
            <View key={i} style={styles.listItem}>
              <Feather name="x-circle" size={14} color="#EF4444" />
              <Text style={[styles.listText, { color: colors.foreground, fontFamily: "Inter_400Regular" }]}>{d}</Text>
            </View>
          ))}
        </View>

        <View style={{ height: insets.bottom + 32 }} />
      </ScrollView>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 8, backgroundColor: colors.background, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn2}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>First Aid Guide 🩹</Text>
      </View>

      <TouchableOpacity onPress={() => Linking.openURL("tel:108")} style={[styles.emergencyBanner, { backgroundColor: "#EF4444" }]}>
        <Feather name="phone" size={18} color="#fff" />
        <Text style={[styles.emergencyText, { fontFamily: "Inter_700Bold" }]}>Emergency: Call 108 (Ambulance India)</Text>
      </TouchableOpacity>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.list}>
        {GUIDES.map((g) => {
          const sc = SEV_COLOR[g.severity];
          return (
            <TouchableOpacity key={g.id} onPress={() => setSelected(g)}
              style={[styles.guideCard, { backgroundColor: colors.card, borderColor: colors.border }]} activeOpacity={0.8}>
              <Text style={styles.cardEmoji}>{g.emoji}</Text>
              <View style={{ flex: 1 }}>
                <Text style={[styles.cardTitle, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>{g.title}</Text>
                <View style={[styles.sevTag, { backgroundColor: sc + "20" }]}>
                  <Text style={[styles.sevTagText, { color: sc, fontFamily: "Inter_500Medium" }]}>{SEV_LABEL[g.severity]}</Text>
                </View>
              </View>
              {g.callAmbulance && <Feather name="phone" size={14} color="#EF4444" />}
              <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
            </TouchableOpacity>
          );
        })}
        <View style={{ height: insets.bottom + 32 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  body: { paddingHorizontal: 20 },
  backBtn: { flexDirection: "row", alignItems: "center", gap: 8, padding: 6, marginBottom: 20 },
  guideHeader: { flexDirection: "row", alignItems: "center", gap: 16, borderRadius: 18, borderWidth: 1, padding: 18, marginBottom: 16 },
  guideEmoji: { fontSize: 44 },
  guideTitle: { fontSize: 22, marginBottom: 8 },
  sevBadge: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 20, alignSelf: "flex-start" },
  sevText: { color: "#fff", fontSize: 12, fontWeight: "700" },
  callBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", height: 54, borderRadius: 14, gap: 10, backgroundColor: "#EF4444", marginBottom: 16 },
  callBtnText: { color: "#fff", fontSize: 16 },
  section: { borderRadius: 16, borderWidth: 1, padding: 16, marginBottom: 14, gap: 10 },
  sectionTitle: { fontSize: 16, marginBottom: 8 },
  listItem: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  bullet: { width: 6, height: 6, borderRadius: 3, marginTop: 7 },
  listText: { fontSize: 14, lineHeight: 21, flex: 1 },
  stepItem: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  stepNum: { width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  stepNumText: { color: "#fff", fontSize: 12, fontWeight: "700" },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 0.5, gap: 12 },
  backBtn2: { padding: 6 },
  headerTitle: { flex: 1, fontSize: 20 },
  emergencyBanner: { flexDirection: "row", alignItems: "center", justifyContent: "center", height: 48, gap: 10 },
  emergencyText: { color: "#fff", fontSize: 15 },
  list: { padding: 16, gap: 10 },
  guideCard: { flexDirection: "row", alignItems: "center", gap: 14, borderRadius: 16, borderWidth: 1, padding: 14 },
  cardEmoji: { fontSize: 30 },
  cardTitle: { fontSize: 16, marginBottom: 6 },
  sevTag: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 20, alignSelf: "flex-start" },
  sevTagText: { fontSize: 11 },
});
