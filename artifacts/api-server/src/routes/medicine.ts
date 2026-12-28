import { Router } from "express";
import {
  searchMedicine,
  scanMedicineFromImage,
  compareMedicines,
  checkInteractions,
  chatAboutMedicine,
  calcKidsDose,
  checkSymptoms,
  identifyPill,
  foodDrugInteraction,
  calcAdultDose,
  RateLimitError,
} from "../services/gemini";

const medicineRouter = Router();

function handleError(
  res: import("express").Response,
  err: unknown,
  label: string,
) {
  console.log("\n================ ERROR =================");
  console.log(label);

  if (err instanceof Error) {
    console.log(err.message);
    console.log(err.stack);
  } else {
    console.log(err);
  }

  console.log("========================================\n");

  if (err instanceof RateLimitError) {
    return res.status(429).json({
      error: err.message,
      retryAfter: err.retryAfter,
    });
  }

  return res.status(500).json({
    error: err instanceof Error ? err.message : "Unknown error",
  });
}

medicineRouter.post("/medicine/search", async (req, res) => {
  const { query } = req.body as { query?: string };
  if (!query || typeof query !== "string" || query.trim().length === 0) {
    res.status(400).json({ error: "query is required" });
    return;
  }
  try {
    const result = await searchMedicine(query.trim());
    res.json(result);
  } catch (err) {
    handleError(res, err, "Medicine search");
  }
});

medicineRouter.post("/medicine/scan", async (req, res) => {
  const { imageBase64, mimeType } = req.body as {
    imageBase64?: string;
    mimeType?: string;
  };
  if (!imageBase64 || typeof imageBase64 !== "string") {
    res.status(400).json({ error: "imageBase64 is required" });
    return;
  }
  if (!mimeType || typeof mimeType !== "string") {
    res.status(400).json({ error: "mimeType is required" });
    return;
  }
  if (!["image/jpeg", "image/png", "image/webp"].includes(mimeType.toLowerCase())) {
    res.status(400).json({ error: "Please upload a JPEG, PNG, or WebP medicine image." });
    return;
  }
  if (imageBase64.length > 18 * 1024 * 1024) {
    res.status(413).json({ error: "Image is too large. Please choose a smaller or clearer photo." });
    return;
  }
  try {
    const result = await scanMedicineFromImage(imageBase64, mimeType);
    res.json(result);
  } catch (err) {
    handleError(res, err, "Medicine scan");
  }
});

medicineRouter.post("/medicine/compare", async (req, res) => {
  const { medicine1, medicine2 } = req.body as {
    medicine1?: unknown;
    medicine2?: unknown;
  };
  if (!medicine1 || typeof medicine1 !== "string" || medicine1.trim().length === 0) {
    res.status(400).json({ error: "medicine1 must be a non-empty string" });
    return;
  }
  if (!medicine2 || typeof medicine2 !== "string" || medicine2.trim().length === 0) {
    res.status(400).json({ error: "medicine2 must be a non-empty string" });
    return;
  }
  try {
    const result = await compareMedicines(medicine1.trim(), medicine2.trim());
    res.json(result);
  } catch (err) {
    handleError(res, err, "Medicine comparison");
  }
});

medicineRouter.post("/medicine/interaction", async (req, res) => {
  const { medicines } = req.body as { medicines?: unknown };
  if (!Array.isArray(medicines) || medicines.length < 2 || medicines.length > 5) {
    res.status(400).json({ error: "medicines must be an array of 2-5 medicine names" });
    return;
  }
  const meds = medicines as unknown[];
  for (const m of meds) {
    if (typeof m !== "string" || m.trim().length === 0) {
      res.status(400).json({ error: "Each medicine must be a non-empty string" });
      return;
    }
  }
  try {
    const result = await checkInteractions(meds as string[]);
    res.json(result);
  } catch (err) {
    handleError(res, err, "Drug interaction check");
  }
});

medicineRouter.post("/medicine/chat", async (req, res) => {
  const { medicine, question, history } = req.body as {
    medicine?: string; question?: string; history?: unknown;
  };
  if (!question || typeof question !== "string" || question.trim().length === 0) {
    res.status(400).json({ error: "question is required" }); return;
  }
  const hist = Array.isArray(history) ? (history as Array<{ role: string; text: string }>) : [];
  try {
    const topic = typeof medicine === "string" && medicine.trim() ? medicine.trim() : "general health and everyday questions";
    const answer = await chatAboutMedicine(topic, question.trim(), hist);
    res.json({ answer });
  } catch (err) { handleError(res, err, "Medicine chat"); }
});

medicineRouter.post("/medicine/symptoms", async (req, res) => {
  const { symptoms, age, gender } = req.body as { symptoms?: string; age?: unknown; gender?: string };
  if (!symptoms || typeof symptoms !== "string" || symptoms.trim().length === 0) {
    res.status(400).json({ error: "symptoms is required" }); return;
  }
  try {
    const result = await checkSymptoms(symptoms.trim(), typeof age === "number" ? age : 30, typeof gender === "string" ? gender : "adult");
    res.json(result);
  } catch (err) { handleError(res, err, "Symptom check"); }
});

medicineRouter.post("/medicine/pill-id", async (req, res) => {
  const { color, shape, markings, size } = req.body as { color?: string; shape?: string; markings?: string; size?: string };
  if (!color && !shape && !markings) { res.status(400).json({ error: "At least color, shape, or markings required" }); return; }
  try {
    const result = await identifyPill(color ?? "unknown", shape ?? "unknown", markings ?? "", size ?? "medium");
    res.json(result);
  } catch (err) { handleError(res, err, "Pill identification"); }
});

medicineRouter.post("/medicine/food-drug", async (req, res) => {
  const { medicine } = req.body as { medicine?: string };
  if (!medicine || typeof medicine !== "string" || medicine.trim().length === 0) {
    res.status(400).json({ error: "medicine is required" }); return;
  }
  try {
    const result = await foodDrugInteraction(medicine.trim());
    res.json(result);
  } catch (err) { handleError(res, err, "Food-drug interaction"); }
});

medicineRouter.post("/medicine/adult-dose", async (req, res) => {
  const { medicine, weightKg, age, conditions } = req.body as { medicine?: string; weightKg?: unknown; age?: unknown; conditions?: string };
  if (!medicine || typeof medicine !== "string" || medicine.trim().length === 0) {
    res.status(400).json({ error: "medicine is required" }); return;
  }
  if (typeof weightKg !== "number" || weightKg <= 0) {
    res.status(400).json({ error: "weightKg (>0) required" }); return;
  }
  try {
    const result = await calcAdultDose(medicine.trim(), weightKg, typeof age === "number" ? age : 30, typeof conditions === "string" ? conditions : "");
    res.json(result);
  } catch (err) { handleError(res, err, "Adult dose"); }
});

medicineRouter.post("/medicine/kids-dose", async (req, res) => {
  const { medicine, ageYears, ageMonths, weightKg } = req.body as {
    medicine?: string; ageYears?: unknown; ageMonths?: unknown; weightKg?: unknown;
  };
  if (!medicine || typeof medicine !== "string" || medicine.trim().length === 0) {
    res.status(400).json({ error: "medicine is required" }); return;
  }
  if (typeof ageYears !== "number" || typeof weightKg !== "number" || weightKg <= 0) {
    res.status(400).json({ error: "ageYears and weightKg (>0) are required numbers" }); return;
  }
  try {
    const result = await calcKidsDose(medicine.trim(), ageYears, typeof ageMonths === "number" ? ageMonths : 0, weightKg);
    res.json(result);
  } catch (err) { handleError(res, err, "Kids dose"); }
});

export default medicineRouter;
