import { Router } from "express";
import healthRoutes from "./healthRoutes.js";
import agendamentoRoutes from "./agendamentoRoutes.js";
import authRoutes from "./authRoutes.js";
import medicosRoutes from "./medicosRoutes.js";
import especialidadesRoutes from "./especialidadesRoutes.js";
import iaRoutes from "./iaRoutes.js";
import clinicasRoutes from "./clinicasRoutes.js";
import disponibilidadesRoutes from "./disponibilidadesRoutes.js";
import profissionalRoutes from "./profissionalRoutes.js";
import notificacaoRoutes from "./notificacaoRoutes.js";
import adminRoutes from "./adminRoutes.js";
import supportRoutes from "./supportRoutes.js";
import { openapi } from "../openapi.js";

const router = Router();

router.get("/openapi.json", (_req, res) => res.status(200).json(openapi));
router.use("/", healthRoutes);
router.use("/auth", authRoutes);
router.use("/medicos", medicosRoutes);
router.use("/especialidades", especialidadesRoutes);
router.use("/clinicas", clinicasRoutes);
router.use("/disponibilidades", disponibilidadesRoutes);
router.use("/agendamentos", agendamentoRoutes);
router.use("/profissional", profissionalRoutes);
router.use("/notificacoes", notificacaoRoutes);
router.use("/ia", iaRoutes);
router.use("/admin", adminRoutes);
router.use("/suporte", supportRoutes);

export default router;
