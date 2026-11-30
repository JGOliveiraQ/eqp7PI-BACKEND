import { Router } from "express";
import {
  listarNotificacoes,
  obterNotificacao,
  marcarComoLida,
  marcarTodasComoLidas,
  registrarPushSubscription,
  removerPushSubscription,
  obterChavePublicaPush,
} from "../controllers/notificacaoController.js";
import { autenticarToken } from "../middlewares/authMiddleware.js";
import { autorizar } from "../middlewares/roleMiddleware.js";
import { asyncHandler } from "../middlewares/asyncHandler.js";

const router = Router();
router.use(autenticarToken, autorizar("PACIENTE", "MEDICO", "ADMIN"));

router.get("/vapid-public-key", asyncHandler(obterChavePublicaPush));
router.get("/", asyncHandler(listarNotificacoes));
router.get("/:id", asyncHandler(obterNotificacao));
router.put("/ler-todas", asyncHandler(marcarTodasComoLidas));
router.put("/:id/lida", asyncHandler(marcarComoLida));
router.post("/push/subscribe", asyncHandler(registrarPushSubscription));
router.delete("/push/subscribe", asyncHandler(removerPushSubscription));

export default router;
