
import { Router, type IRouter } from "express";
import healthRouter from "./health";
import medicineRouter from "./medicine";
import diseaseRouter from "./disease";
import wellnessRouter from "./wellness";

const router: IRouter = Router();

router.use(healthRouter);
router.use(medicineRouter);
router.use(diseaseRouter);
router.use(wellnessRouter);

export default router;
