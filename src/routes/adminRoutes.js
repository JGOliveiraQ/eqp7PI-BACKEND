import { Router } from "express";
import {
  resumoAdministrativo,
  adminListarClinicas,
  adminCriarClinica,
  adminAtualizarClinica,
  adminListarEspecialidades,
  adminCriarEspecialidade,
  adminCriarMedico,
  adminAtualizarMedico,
  adminListarLogs
} from "../controllers/adminController.js";
import { enviarNotificacaoGeralAdmin } from "../controllers/notificacaoController.js";
import { asyncHandler } from "../middlewares/asyncHandler.js";
import { autenticarToken } from "../middlewares/authMiddleware.js";
import { autorizar } from "../middlewares/roleMiddleware.js";

const router = Router();

router.get("/resumo", autenticarToken, autorizar("ADMIN"), asyncHandler(resumoAdministrativo));

router.get("/clinicas", autenticarToken, autorizar("ADMIN"), asyncHandler(adminListarClinicas));
router.post("/clinicas", autenticarToken, autorizar("ADMIN"), asyncHandler(adminCriarClinica));
router.put("/clinicas/:id", autenticarToken, autorizar("ADMIN"), asyncHandler(adminAtualizarClinica));

router.get("/especialidades", autenticarToken, autorizar("ADMIN"), asyncHandler(adminListarEspecialidades));
router.post("/especialidades", autenticarToken, autorizar("ADMIN"), asyncHandler(adminCriarEspecialidade));

router.post("/medicos", autenticarToken, autorizar("ADMIN"), asyncHandler(adminCriarMedico));
router.put("/medicos/:id", autenticarToken, autorizar("ADMIN"), asyncHandler(adminAtualizarMedico));

router.get("/logs", autenticarToken, autorizar("ADMIN"), asyncHandler(adminListarLogs));
router.post("/notificacoes/gerais", autenticarToken, autorizar("ADMIN"), asyncHandler(enviarNotificacaoGeralAdmin));

export default router;
