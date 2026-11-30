import express from "express";
import { autenticarToken } from "../middlewares/authMiddleware.js";
import { autorizar } from "../middlewares/roleMiddleware.js";
import {
  criarChamadoPaciente,
  listarChamadosPaciente,
  obterMensagensChamadoPaciente,
  enviarMensagemPaciente,
  listarChamadosAdmin,
  obterMensagensChamadoAdmin,
  enviarMensagemAdmin,
  concluirChamadoAdmin,
} from "../controllers/supportController.js";
import {
  analisarChamadoPaciente,
  sugerirSolucoesPaciente,
  assistenciaAdminChamado,
} from "../controllers/supportIaController.js";

const router = express.Router();

router.post("/chamados", autenticarToken, autorizar("PACIENTE"), criarChamadoPaciente);
router.get("/chamados", autenticarToken, autorizar("PACIENTE"), listarChamadosPaciente);
router.get("/chamados/:id/mensagens", autenticarToken, autorizar("PACIENTE"), obterMensagensChamadoPaciente);
router.post("/chamados/:id/mensagens", autenticarToken, autorizar("PACIENTE"), enviarMensagemPaciente);
router.post("/ia/analisar", autenticarToken, autorizar("PACIENTE"), analisarChamadoPaciente);
router.post("/chamados/:id/ia/sugestoes", autenticarToken, autorizar("PACIENTE"), sugerirSolucoesPaciente);

router.get("/admin/chamados", autenticarToken, autorizar("ADMIN"), listarChamadosAdmin);
router.get("/admin/chamados/:id/mensagens", autenticarToken, autorizar("ADMIN"), obterMensagensChamadoAdmin);
router.post("/admin/chamados/:id/mensagens", autenticarToken, autorizar("ADMIN"), enviarMensagemAdmin);
router.put("/admin/chamados/:id/concluir", autenticarToken, autorizar("ADMIN"), concluirChamadoAdmin);
router.post("/admin/chamados/:id/ia/assistencia", autenticarToken, autorizar("ADMIN"), assistenciaAdminChamado);

export default router;
