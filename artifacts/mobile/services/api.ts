import { getApiBaseUrl } from "./apiConfig";
import type {
  MedicineInfo,
  DiseaseInfo,
  ComparisonResult,
  InteractionResult,
  KidsDoseResult,
} from "@/types/medicine";

/** Thrown when the API returns HTTP 429 (rate limit). */
export class RateLimitError extends Error {
  retryAfter: number;

  constructor(retryAfter: number, message?: string) {
    super(message ?? `API rate limit reached. Please wait ${retryAfter}s.`);
    this.name = "RateLimitError";
    this.retryAfter = retryAfter;
  }
}

async function post<T>(
  path: string,
  body: Record<string, unknown>
): Promise<T> {
  const url = `${getApiBaseUrl()}/api${path}`;

  

  let response: Response;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 60000);
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Network connection failed";
    if (controller.signal.aborted) {
      throw new Error("The request timed out. Your internet may be slow; please retry.");
    }
    throw new Error(`Cannot reach the medicine API at ${url}. Check your internet connection and retry. (${detail})`);
  } finally {
    clearTimeout(timeout);
  }

  const text = await response.text();

  let data: any;

  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(
      `Server returned invalid JSON.\nStatus: ${response.status}\nResponse:\n${text}`
    );
  }

  if (response.status === 429) {
    throw new RateLimitError(
      data.retryAfter ?? 60,
      data.error
    );
  }

  if (!response.ok) {
    throw new Error(data.error ?? "Request failed");
  }

  return data as T;
}

export async function apiSearchMedicine(query: string): Promise<MedicineInfo> {
  return post("/medicine/search", { query });
}

export async function apiScanMedicine(
  imageBase64: string,
  mimeType: string
): Promise<MedicineInfo> {
  return post("/medicine/scan", { imageBase64, mimeType });
}

export async function apiCompareMedicines(
  medicine1: string,
  medicine2: string
): Promise<ComparisonResult> {
  return post("/medicine/compare", { medicine1, medicine2 });
}

export async function apiSearchDisease(query: string): Promise<DiseaseInfo> {
  return post("/disease/search", { query });
}

export async function apiCheckInteractions(
  medicines: string[]
): Promise<InteractionResult> {
  return post("/medicine/interaction", { medicines });
}

export interface ChatMessage {
  role: "user" | "ai";
  text: string;
}

export async function apiChatAboutMedicine(
  medicine: string,
  question: string,
  history: ChatMessage[]
): Promise<{ answer: string }> {
  // Older deployed API builds required a non-empty medicine field even for
  // general questions. Send a neutral topic so both old and updated servers
  // can process open-ended chat requests.
  return post("/medicine/chat", {
    medicine: medicine?.trim() || "General health and everyday questions",
    question: question.trim(),
    history: history.map((item) => ({
      role: item.role === "user" ? "user" : "ai",
      text: item.text,
    })),
  });
}

export async function apiKidsDose(
  medicine: string,
  ageYears: number,
  ageMonths: number,
  weightKg: number
): Promise<KidsDoseResult> {
  return post("/medicine/kids-dose", {
    medicine,
    ageYears,
    ageMonths,
    weightKg,
  });
}

export interface WellnessHistoryEntry {
  date: string;
  bpm: number;
  hrvRmssd: number;
  stressScore: number;
  sleep?: string;
  stress?: string;
  activity?: string;
}

export interface WellnessInsight {
  summary: string;
  insight: string;
  tips: string[];
  see_doctor_note: string;
  disclaimer: string;
}

export async function apiWellnessInsight(
  history: WellnessHistoryEntry[]
): Promise<WellnessInsight> {
  return post("/wellness/insight", { history });
}