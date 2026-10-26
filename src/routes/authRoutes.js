import { Router } from "express";
import {
  atualizarPerfilPaciente,
  cadastrarPaciente,
  loginAdministrador,
  loginMedico,
  loginPaciente,
  obterPerfilPaciente,
  solicitarRecuperacaoSenha
} from "../controllers/authController.js";
import { autenticarToken } from "../middlewares/authMiddleware.js";
import { asyncHandler } from "../middlewares/asyncHandler.js";
import { autorizar } from "../middlewares/roleMiddleware.js";

const router = Router();

router.post("/cadastro", asyncHandler(cadastrarPaciente));
router.post("/login", asyncHandler(loginPaciente));
router.post("/login-medico", asyncHandler(loginMedico));
router.post("/login-admin", asyncHandler(loginAdministrador));
router.post("/recuperar-senha", asyncHandler(solicitarRecuperacaoSenha));
router.get("/perfil", autenticarToken, autorizar("PACIENTE"), asyncHandler(obterPerfilPaciente));
router.put("/perfil", autenticarToken, autorizar("PACIENTE"), asyncHandler(atualizarPerfilPaciente));

export default router;
