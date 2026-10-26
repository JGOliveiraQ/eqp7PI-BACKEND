import { Router } from "express";
import {
  cancelarAgendamento,
  avaliarAgendamento,
  criarAgendamento,
  listarAgendamentosPaciente,
  listarAgendamentosProfissional,
  reagendarAgendamento
} from "../controllers/agendamentoController.js";
import { autenticarToken } from "../middlewares/authMiddleware.js";
import { asyncHandler } from "../middlewares/asyncHandler.js";
import { autorizar } from "../middlewares/roleMiddleware.js";

const router = Router();

router.use(autenticarToken);

router.get("/profissional", autorizar("MEDICO"), asyncHandler(listarAgendamentosProfissional));
router.post("/", autorizar("PACIENTE"), asyncHandler(criarAgendamento));
router.get("/meus-agendamentos", autorizar("PACIENTE"), asyncHandler(listarAgendamentosPaciente));
router.post("/:id/avaliacao", autorizar("PACIENTE"), asyncHandler(avaliarAgendamento));
router.put("/:id/reagendar", autorizar("PACIENTE"), asyncHandler(reagendarAgendamento));
router.put("/:id/cancelar", autorizar("PACIENTE"), asyncHandler(cancelarAgendamento));

export default router;

