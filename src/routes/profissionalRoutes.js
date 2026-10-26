import { Router } from "express";
import { atualizarMeuPerfil, atualizarStatusConsulta, obterDetalheConsulta, obterMeuPerfil, obterPacienteDoMedico, salvarProntuario } from "../controllers/profissionalController.js";
import { autenticarToken } from "../middlewares/authMiddleware.js";
import { autorizar } from "../middlewares/roleMiddleware.js";
import { asyncHandler } from "../middlewares/asyncHandler.js";

const router = Router();
router.use(autenticarToken, autorizar("MEDICO"));
router.get("/me", asyncHandler(obterMeuPerfil));
router.put("/me", asyncHandler(atualizarMeuPerfil));
router.get("/consultas/:id", asyncHandler(obterDetalheConsulta));
router.put("/consultas/:id/status", asyncHandler(atualizarStatusConsulta));
router.put("/consultas/:id/prontuario", asyncHandler(salvarProntuario));
router.get("/pacientes/:id", asyncHandler(obterPacienteDoMedico));
export default router;
