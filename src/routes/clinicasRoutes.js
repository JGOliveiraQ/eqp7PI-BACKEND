import { Router } from "express";
import { atualizarClinica, criarClinica, listarClinicas } from "../controllers/clinicaController.js";
import { autenticarToken } from "../middlewares/authMiddleware.js";
import { autorizar } from "../middlewares/roleMiddleware.js";
import { asyncHandler } from "../middlewares/asyncHandler.js";

const router = Router();
router.get("/", asyncHandler(listarClinicas));
router.post("/", autenticarToken, autorizar("ADMIN"), asyncHandler(criarClinica));
router.put("/:id", autenticarToken, autorizar("ADMIN"), asyncHandler(atualizarClinica));
export default router;
