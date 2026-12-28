import AsyncStorage from "@react-native-async-storage/async-storage";
import type { HistoryItem, MedicineInfo } from "@/types/medicine";
import { pushSyncData } from "./syncApi";

/** Writes to local storage (source of truth for guest mode) and, best-effort,
 * mirrors the same value to the account's synced data if logged in. */
async function persist(key: string, value: unknown): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(value));
  void pushSyncData(key, value);
}

const KEYS = {
  FAVORITES: "mediapp:favorites",
  HISTORY: "mediapp:history",
  RECENT: "mediapp:recent_medicines",
  SETTINGS: "mediapp:settings",
  CABINET: "mediapp:cabinet",
  TRACKER_MEDICINES: "mediapp:tracker_medicines",
  TRACKER_DOSES: "mediapp:tracker_doses",
  ALLERGIES: "mediapp:allergies",
  EMERGENCY_PROFILE: "mediapp:emergency_profile",
} as const;

function noteKey(medicineName: string): string {
  return `mediapp:note:${medicineName.toLowerCase().trim().replace(/\s+/g, "_")}`;
}

const MAX_HISTORY = 50;
const MAX_RECENT = 10;

export interface AppSettings {
  isDarkMode: boolean;
  language: "en" | "hi" | "gu";
}

// ─── Cabinet ──────────────────────────────────────────────────────────────────
export interface CabinetItem {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  expiryDate: string; // YYYY-MM-DD
  notes: string;
  addedAt: number;
}

export async function getCabinet(): Promise<CabinetItem[]> {
  const raw = await AsyncStorage.getItem(KEYS.CABINET);
  return raw ? (JSON.parse(raw) as CabinetItem[]) : [];
}

export async function addCabinetItem(item: CabinetItem): Promise<CabinetItem[]> {
  const items = await getCabinet();
  items.unshift(item);
  await persist(KEYS.CABINET, items);
  return items;
}

export async function updateCabinetItem(id: string, updates: Partial<CabinetItem>): Promise<CabinetItem[]> {
  const items = await getCabinet();
  const idx = items.findIndex((i) => i.id === id);
  if (idx !== -1) items[idx] = { ...items[idx], ...updates };
  await persist(KEYS.CABINET, items);
  return items;
}

export async function removeCabinetItem(id: string): Promise<CabinetItem[]> {
  const items = await getCabinet();
  const updated = items.filter((i) => i.id !== id);
  await persist(KEYS.CABINET, updated);
  return updated;
}

// ─── Daily Dose Tracker ───────────────────────────────────────────────────────
export interface TrackedMedicine {
  name: string;
  schedule: ("morning" | "afternoon" | "night")[];
}

export interface DoseRecord {
  date: string;       // YYYY-MM-DD
  medicine: string;
  slot: "morning" | "afternoon" | "night";
  taken: boolean;
}

export async function getTrackedMedicines(): Promise<TrackedMedicine[]> {
  const raw = await AsyncStorage.getItem(KEYS.TRACKER_MEDICINES);
  return raw ? (JSON.parse(raw) as TrackedMedicine[]) : [];
}

export async function saveTrackedMedicines(medicines: TrackedMedicine[]): Promise<void> {
  await persist(KEYS.TRACKER_MEDICINES, medicines);
}

export async function getTodayDoses(date: string): Promise<DoseRecord[]> {
  const raw = await AsyncStorage.getItem(`mediapp:doses:${date}`);
  return raw ? (JSON.parse(raw) as DoseRecord[]) : [];
}

export async function saveDoseRecord(record: DoseRecord): Promise<void> {
  const existing = await getTodayDoses(record.date);
  const idx = existing.findIndex(
    (r) => r.medicine === record.medicine && r.slot === record.slot
  );
  if (idx !== -1) existing[idx] = record;
  else existing.push(record);
  await persist(`mediapp:doses:${record.date}`, existing);
}

// ─── Allergies ────────────────────────────────────────────────────────────────
export async function getAllergies(): Promise<string[]> {
  const raw = await AsyncStorage.getItem(KEYS.ALLERGIES);
  return raw ? (JSON.parse(raw) as string[]) : [];
}

export async function addAllergy(allergen: string): Promise<string[]> {
  const list = await getAllergies();
  const norm = allergen.trim().toLowerCase();
  if (!list.map((a) => a.toLowerCase()).includes(norm)) {
    list.push(allergen.trim());
    await persist(KEYS.ALLERGIES, list);
  }
  return list;
}

export async function removeAllergy(allergen: string): Promise<string[]> {
  const list = await getAllergies();
  const updated = list.filter((a) => a.toLowerCase() !== allergen.toLowerCase());
  await persist(KEYS.ALLERGIES, updated);
  return updated;
}

// ─── Emergency Profile ────────────────────────────────────────────────────────
export interface EmergencyProfile {
  name: string;
  bloodGroup: string;
  age: string;
  phone: string;
  emergencyContact: string;
  emergencyPhone: string;
  chronicConditions: string;
}

const EMPTY_PROFILE: EmergencyProfile = {
  name: "", bloodGroup: "", age: "", phone: "",
  emergencyContact: "", emergencyPhone: "", chronicConditions: "",
};

export async function getEmergencyProfile(): Promise<EmergencyProfile> {
  const raw = await AsyncStorage.getItem(KEYS.EMERGENCY_PROFILE);
  return raw ? { ...EMPTY_PROFILE, ...(JSON.parse(raw) as Partial<EmergencyProfile>) } : EMPTY_PROFILE;
}

export async function saveEmergencyProfile(profile: EmergencyProfile): Promise<void> {
  await persist(KEYS.EMERGENCY_PROFILE, profile);
}

// ─── Favorites ────────────────────────────────────────────────────────────────
export async function getFavorites(): Promise<string[]> {
  const raw = await AsyncStorage.getItem(KEYS.FAVORITES);
  return raw ? (JSON.parse(raw) as string[]) : [];
}

export async function addFavorite(name: string): Promise<string[]> {
  const favs = await getFavorites();
  if (!favs.includes(name)) {
    favs.unshift(name);
    await persist(KEYS.FAVORITES, favs);
  }
  return favs;
}

export async function removeFavorite(name: string): Promise<string[]> {
  const favs = await getFavorites();
  const updated = favs.filter((f) => f !== name);
  await persist(KEYS.FAVORITES, updated);
  return updated;
}

export async function isFavorite(name: string): Promise<boolean> {
  const favs = await getFavorites();
  return favs.includes(name);
}

// ─── History ──────────────────────────────────────────────────────────────────
export async function getHistory(): Promise<HistoryItem[]> {
  const raw = await AsyncStorage.getItem(KEYS.HISTORY);
  return raw ? (JSON.parse(raw) as HistoryItem[]) : [];
}

export async function addToHistory(name: string): Promise<HistoryItem[]> {
  const history = await getHistory();
  const filtered = history.filter((h) => h.name !== name);
  filtered.unshift({ name, timestamp: Date.now() });
  const trimmed = filtered.slice(0, MAX_HISTORY);
  await persist(KEYS.HISTORY, trimmed);
  return trimmed;
}

export async function clearHistory(): Promise<void> {
  await persist(KEYS.HISTORY, []);
}

// ─── Recent medicines ─────────────────────────────────────────────────────────
export async function getRecentMedicines(): Promise<MedicineInfo[]> {
  const raw = await AsyncStorage.getItem(KEYS.RECENT);
  return raw ? (JSON.parse(raw) as MedicineInfo[]) : [];
}

export async function addRecentMedicine(medicine: MedicineInfo): Promise<void> {
  const recent = await getRecentMedicines();
  const filtered = recent.filter((m) => m.name !== medicine.name);
  filtered.unshift(medicine);
  const trimmed = filtered.slice(0, MAX_RECENT);
  await persist(KEYS.RECENT, trimmed);
}

// ─── Settings ─────────────────────────────────────────────────────────────────
export async function getSettings(): Promise<AppSettings> {
  const raw = await AsyncStorage.getItem(KEYS.SETTINGS);
  const defaults: AppSettings = { isDarkMode: false, language: "en" };
  return raw ? { ...defaults, ...(JSON.parse(raw) as Partial<AppSettings>) } : defaults;
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await persist(KEYS.SETTINGS, settings);
}

// ─── Health Vitals ────────────────────────────────────────────────────────────
export type VitalType = "bp" | "sugar_fasting" | "sugar_pp" | "weight" | "heart_rate" | "temperature" | "spo2";

export interface VitalRecord {
  id: string;
  type: VitalType;
  value: string;
  unit: string;
  date: string;
  note: string;
  timestamp: number;
}

export async function getVitals(type?: VitalType): Promise<VitalRecord[]> {
  const raw = await AsyncStorage.getItem("mediapp:vitals");
  const all = raw ? (JSON.parse(raw) as VitalRecord[]) : [];
  return type ? all.filter((v) => v.type === type) : all;
}

export async function addVitalRecord(record: VitalRecord): Promise<VitalRecord[]> {
  const all = await getVitals();
  all.unshift(record);
  const trimmed = all.slice(0, 200);
  await persist("mediapp:vitals", trimmed);
  return trimmed;
}

export async function deleteVitalRecord(id: string): Promise<VitalRecord[]> {
  const all = await getVitals();
  const updated = all.filter((v) => v.id !== id);
  await persist("mediapp:vitals", updated);
  return updated;
}

// ─── Medicine Reminders ───────────────────────────────────────────────────────
export interface MedicineReminder {
  id: string;
  medicine: string;
  label: string;
  hour: number;
  minute: number;
  notificationId: string;
  days: string;
}

export async function getReminders(): Promise<MedicineReminder[]> {
  const raw = await AsyncStorage.getItem("mediapp:reminders");
  return raw ? (JSON.parse(raw) as MedicineReminder[]) : [];
}

export async function saveReminder(reminder: MedicineReminder): Promise<MedicineReminder[]> {
  const list = await getReminders();
  const idx = list.findIndex((r) => r.id === reminder.id);
  if (idx !== -1) list[idx] = reminder; else list.unshift(reminder);
  await persist("mediapp:reminders", list);
  return list;
}

export async function deleteReminder(id: string): Promise<MedicineReminder[]> {
  const list = await getReminders();
  const updated = list.filter((r) => r.id !== id);
  await persist("mediapp:reminders", updated);
  return updated;
}

async function persistNote(key: string, text: string): Promise<void> {
  await AsyncStorage.setItem(key, text);
  void pushSyncData(key, text);
}

// ─── Medicine notes ───────────────────────────────────────────────────────────
export async function getMedicineNote(medicineName: string): Promise<string> {
  const raw = await AsyncStorage.getItem(noteKey(medicineName));
  return raw ?? "";
}

export async function saveMedicineNote(medicineName: string, note: string): Promise<void> {
  if (note.trim().length === 0) {
    await AsyncStorage.removeItem(noteKey(medicineName));
  } else {
    await persistNote(noteKey(medicineName), note);
  }
}

export async function deleteMedicineNote(medicineName: string): Promise<void> {
  await AsyncStorage.removeItem(noteKey(medicineName));
}

// ─── Pulse (camera heart rate + HRV) readings ────────────────────────────────
export interface PulseReading {
  id: string;
  bpm: number;
  hrvRmssd: number; // ms — root-mean-square of successive beat-interval differences
  stressScore: number; // 0-100, higher = calmer
  confidence: "low" | "medium" | "high";
  date: string; // YYYY-MM-DD
  timestamp: number;
}

const PULSE_KEY = "mediapp:pulse_readings";

export async function getPulseReadings(): Promise<PulseReading[]> {
  const raw = await AsyncStorage.getItem(PULSE_KEY);
  const all = raw ? (JSON.parse(raw) as PulseReading[]) : [];
  return all.sort((a, b) => b.timestamp - a.timestamp);
}

export async function addPulseReading(reading: PulseReading): Promise<PulseReading[]> {
  const all = await getPulseReadings();
  const updated = [reading, ...all].slice(0, 200);
  await persist(PULSE_KEY, updated);
  return updated;
}

export async function deletePulseReading(id: string): Promise<PulseReading[]> {
  const all = await getPulseReadings();
  const updated = all.filter((r) => r.id !== id);
  await persist(PULSE_KEY, updated);
  return updated;
}

// ─── Daily wellness check-in (self-reported, paired with pulse readings) ────
export interface WellnessCheckin {
  date: string; // YYYY-MM-DD
  sleep?: "poor" | "okay" | "good";
  stress?: "low" | "medium" | "high";
  activity?: "none" | "light" | "active";
}

const WELLNESS_CHECKIN_KEY = "mediapp:wellness_checkins";

export async function getWellnessCheckins(): Promise<WellnessCheckin[]> {
  const raw = await AsyncStorage.getItem(WELLNESS_CHECKIN_KEY);
  return raw ? (JSON.parse(raw) as WellnessCheckin[]) : [];
}

export async function saveWellnessCheckin(checkin: WellnessCheckin): Promise<WellnessCheckin[]> {
  const all = await getWellnessCheckins();
  const withoutToday = all.filter((c) => c.date !== checkin.date);
  const updated = [checkin, ...withoutToday].slice(0, 60);
  await persist(WELLNESS_CHECKIN_KEY, updated);
  return updated;
}

