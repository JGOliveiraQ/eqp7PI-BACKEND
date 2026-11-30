import { Router } from "express";
import { triagemIa } from "../controllers/iaController.js";
import { agendamentoIa } from "../controllers/agendamentoIaController.js";
import { autenticarToken } from "../middlewares/authMiddleware.js";
import { autorizar } from "../middlewares/roleMiddleware.js";
import { asyncHandler } from "../middlewares/asyncHandler.js";

const router = Router();

router.post("/triagem", asyncHandler(triagemIa));
router.post("/agendamento", autenticarToken, autorizar("PACIENTE"), asyncHandler(agendamentoIa));

export default router;
