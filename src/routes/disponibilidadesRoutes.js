import { Router } from "express";
import { cadastrarDisponibilidades, listarDisponibilidades, removerDisponibilidade } from "../controllers/disponibilidadeController.js";
import { autenticarToken } from "../middlewares/authMiddleware.js";
import { autorizar } from "../middlewares/roleMiddleware.js";
import { asyncHandler } from "../middlewares/asyncHandler.js";

const router = Router();
router.get("/", asyncHandler(listarDisponibilidades));
router.post("/:profissionalId", autenticarToken, autorizar("MEDICO", "ADMIN"), asyncHandler(cadastrarDisponibilidades));
router.delete("/:id", autenticarToken, autorizar("MEDICO", "ADMIN"), asyncHandler(removerDisponibilidade));
export default router;
