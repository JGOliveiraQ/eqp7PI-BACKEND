import { Router } from "express";
import {
  atualizarProfissional,
  criarProfissional,
  listarMedicos,
  obterDetalhesMedico
} from "../controllers/medicoController.js";
import { asyncHandler } from "../middlewares/asyncHandler.js";
import { autenticarToken } from "../middlewares/authMiddleware.js";
import { autorizar } from "../middlewares/roleMiddleware.js";

const router = Router();

router.get("/", asyncHandler(listarMedicos));
router.post("/", autenticarToken, autorizar("ADMIN"), asyncHandler(criarProfissional));
router.get("/:id", asyncHandler(obterDetalhesMedico));
router.put("/:id", autenticarToken, autorizar("ADMIN"), asyncHandler(atualizarProfissional));

export default router;
