import { Router } from "express";
import { searchDisease } from "../services/gemini";

const diseaseRouter = Router();

diseaseRouter.post("/disease/search", async (req, res) => {
  const { query } = req.body as { query?: string };
  if (!query || typeof query !== "string" || query.trim().length === 0) {
    res.status(400).json({ error: "query is required" });
    return;
  }

  try {
    const result = await searchDisease(query.trim());
    res.json(result);
  } catch (err) {
    req.log.error({ err }, "Disease search failed");
    res.status(500).json({ error: "Failed to fetch health information. Please try again." });
  }
});

export default diseaseRouter;
