import { Router, type IRouter } from "express";
import { and, eq } from "drizzle-orm";
import { db, userDataTable } from "@workspace/db";
import { requireAuth } from "../middlewares/auth";
import { logger } from "../lib/logger";

const syncRouter: IRouter = Router();

// Fetch every synced key/value for the logged-in user, e.g. on login so the
// device can hydrate its local storage from the account's saved data.
syncRouter.get("/sync", requireAuth, async (req, res) => {
  try {
    const rows = await db.select().from(userDataTable).where(eq(userDataTable.userId, req.userId!));
    const data: Record<string, unknown> = {};
    for (const row of rows) data[row.dataKey] = row.dataValue;
    res.json({ data });
  } catch (err) {
    logger.error({ err }, "Fetching synced data failed");
    res.status(500).json({ error: "Could not fetch synced data" });
  }
});

syncRouter.get("/sync/:key", requireAuth, async (req, res) => {
  const key = String(req.params["key"]);
  try {
    const [row] = await db
      .select()
      .from(userDataTable)
      .where(and(eq(userDataTable.userId, req.userId!), eq(userDataTable.dataKey, key)))
      .limit(1);
    res.json({ value: row ? row.dataValue : null });
  } catch (err) {
    logger.error({ err }, "Fetching synced key failed");
    res.status(500).json({ error: "Could not fetch synced data" });
  }
});

syncRouter.put("/sync/:key", requireAuth, async (req, res) => {
  const key = String(req.params["key"]);
  const { value } = req.body as { value?: unknown };

  if (value === undefined) {
    res.status(400).json({ error: "value is required" });
    return;
  }
  if (key.length > 150) {
    res.status(400).json({ error: "key too long" });
    return;
  }

  try {
    await db
      .insert(userDataTable)
      .values({ userId: req.userId!, dataKey: key, dataValue: value as object })
      .onConflictDoUpdate({
        target: [userDataTable.userId, userDataTable.dataKey],
        set: { dataValue: value as object, updatedAt: new Date() },
      });
    res.json({ ok: true });
  } catch (err) {
    logger.error({ err }, "Saving synced key failed");
    res.status(500).json({ error: "Could not save data" });
  }
});

syncRouter.delete("/sync/:key", requireAuth, async (req, res) => {
  const key = String(req.params["key"]);
  try {
    await db
      .delete(userDataTable)
      .where(and(eq(userDataTable.userId, req.userId!), eq(userDataTable.dataKey, key)));
    res.json({ ok: true });
  } catch (err) {
    logger.error({ err }, "Deleting synced key failed");
    res.status(500).json({ error: "Could not delete data" });
  }
});

export default syncRouter;
