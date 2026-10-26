import { Router } from "express";
import { criarEspecialidade, listarEspecialidades } from "../controllers/especialidadeController.js";
import { autenticarToken } from "../middlewares/authMiddleware.js";
import { autorizar } from "../middlewares/roleMiddleware.js";
import { asyncHandler } from "../middlewares/asyncHandler.js";

const router = Router();

router.get("/", asyncHandler(listarEspecialidades));
router.post("/", autenticarToken, autorizar("ADMIN"), asyncHandler(criarEspecialidade));

export default router;
