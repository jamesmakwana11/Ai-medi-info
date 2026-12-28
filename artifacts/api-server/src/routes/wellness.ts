import { Router, type IRouter } from "express";
import { getWellnessInsight, RateLimitError } from "../services/gemini";
import { logger } from "../lib/logger";

const wellnessRouter: IRouter = Router();

interface WellnessHistoryEntry {
  date: string;
  bpm: number;
  hrvRmssd: number;
  stressScore: number;
  sleep?: string;
  stress?: string;
  activity?: string;
}

wellnessRouter.post("/wellness/insight", async (req, res) => {
  const { history } = req.body as { history?: WellnessHistoryEntry[] };

  if (!Array.isArray(history) || history.length === 0) {
    res.status(400).json({ error: "history is required" });
    return;
  }
  if (history.length > 30) {
    res.status(400).json({ error: "Send at most 30 recent entries" });
    return;
  }

  try {
    const result = await getWellnessInsight(history);
    res.json(result);
  } catch (err) {
    if (err instanceof RateLimitError) {
      res.status(429).json({ error: err.message, retryAfter: err.retryAfter });
      return;
    }
    logger.error({ err }, "Wellness insight failed");
    res.status(500).json({ error: "Could not generate wellness insight. Please try again." });
  }
});

export default wellnessRouter;
