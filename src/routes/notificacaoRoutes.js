import { Router } from "express";
import { listarNotificacoes, marcarComoLida, marcarTodasComoLidas } from "../controllers/notificacaoController.js";
import { autenticarToken } from "../middlewares/authMiddleware.js";
import { autorizar } from "../middlewares/roleMiddleware.js";
import { asyncHandler } from "../middlewares/asyncHandler.js";

const router = Router();
router.use(autenticarToken, autorizar("PACIENTE", "MEDICO"));
router.get("/", asyncHandler(listarNotificacoes));
router.put("/ler-todas", asyncHandler(marcarTodasComoLidas));
router.put("/:id/lida", asyncHandler(marcarComoLida));
export default router;
