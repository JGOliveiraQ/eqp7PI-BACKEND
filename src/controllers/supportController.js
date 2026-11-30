import mongoose from "mongoose";
import Administrador from "../models/Administrador.js";
import ChamadoSuporte from "../models/ChamadoSuporte.js";
import { criarNotificacao } from "../utils/notificacaoHelper.js";
import MensagemSuporte from "../models/MensagemSuporte.js";

const asyncHandler = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);

const obterAdminAutorizado = async (req, res) => {
  const admin = await Administrador.findById(req.usuario?.administradorId);
  if (!admin) {
    res.status(403).json({ message: "Acesso administrativo não autorizado." });
    return null;
  }
  if (Array.isArray(admin.permissoes) && admin.permissoes.length > 0 && !admin.permissoes.includes("suporte")) {
    res.status(403).json({ message: "Você não tem permissão para atendimentos de suporte." });
    return null;
  }
  return admin;
};

const obterChamadoPaciente = async (chamadoId, pacienteId) => {
  if (!mongoose.Types.ObjectId.isValid(chamadoId)) return null;
  return ChamadoSuporte.findOne({ _id: chamadoId, pacienteId });
};

export const criarChamadoPaciente = asyncHandler(async (req, res) => {
  const pacienteId = req.usuario?.pacienteId;
  const assunto = String(req.body?.assunto || "Atendimento de suporte").trim().slice(0, 120) || "Atendimento de suporte";
  const categoria = String(req.body?.categoria || "Outros").trim().slice(0, 60) || "Outros";
  const resumo = String(req.body?.resumo || "").trim().slice(0, 2000);
  const chamado = await ChamadoSuporte.create({ pacienteId, assunto, categoria, resumo });
  return res.status(201).json({ chamado });
});

export const listarChamadosPaciente = asyncHandler(async (req, res) => {
  const chamados = await ChamadoSuporte.find({
    pacienteId: req.usuario?.pacienteId,
    status: { $ne: "Concluído" },
  })
    .sort({ updatedAt: -1 })
    .lean();
  return res.json({ chamados });
});

export const obterMensagensChamadoPaciente = asyncHandler(async (req, res) => {
  const chamado = await obterChamadoPaciente(req.params.id, req.usuario?.pacienteId);
  if (!chamado) return res.status(404).json({ message: "Atendimento não encontrado." });

  const mensagens = await MensagemSuporte.find({ chamadoId: chamado._id }).sort({ createdAt: 1 }).lean();
  await MensagemSuporte.updateMany(
    { chamadoId: chamado._id, remetenteTipo: "admin", lidaPaciente: false },
    { $set: { lidaPaciente: true } }
  );
  await ChamadoSuporte.updateOne({ _id: chamado._id }, { $set: { naoLidasPaciente: 0 } });

  return res.json({ chamado, mensagens });
});

export const enviarMensagemPaciente = asyncHandler(async (req, res) => {
  const chamado = await obterChamadoPaciente(req.params.id, req.usuario?.pacienteId);
  if (!chamado) return res.status(404).json({ message: "Atendimento não encontrado." });
  if (chamado.status === "Concluído") return res.status(400).json({ message: "Este atendimento já foi concluído." });

  const texto = String(req.body?.texto || "").trim();
  if (!texto) return res.status(400).json({ message: "A mensagem não pode ser vazia." });

  const mensagem = await MensagemSuporte.create({
    chamadoId: chamado._id,
    remetenteTipo: "paciente",
    remetenteId: req.usuario.pacienteId,
    texto,
  });

  await ChamadoSuporte.updateOne(
    { _id: chamado._id },
    { $set: { updatedAt: new Date() }, $inc: { naoLidasAdmin: 1 } }
  );

  return res.status(201).json({ mensagem });
});

export const listarChamadosAdmin = asyncHandler(async (req, res) => {
  const admin = await obterAdminAutorizado(req, res);
  if (!admin) return;

  const filtro = {};
  if (req.query.status) filtro.status = String(req.query.status);

  let chamados = await ChamadoSuporte.find(filtro)
    .populate("pacienteId", "nome email")
    .sort({ updatedAt: -1 })
    .lean();

  const termo = String(req.query.busca || "").trim().toLowerCase();
  if (termo) {
    chamados = chamados.filter((chamado) =>
      [chamado.pacienteId?.nome, chamado.pacienteId?.email, chamado.assunto]
        .some((valor) => String(valor || "").toLowerCase().includes(termo))
    );
  }

  return res.json({ chamados });
});

export const obterMensagensChamadoAdmin = asyncHandler(async (req, res) => {
  const admin = await obterAdminAutorizado(req, res);
  if (!admin) return;

  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(404).json({ message: "Atendimento não encontrado." });
  }

  const chamado = await ChamadoSuporte.findById(req.params.id).populate("pacienteId", "nome email").lean();
  if (!chamado) return res.status(404).json({ message: "Atendimento não encontrado." });

  const mensagens = await MensagemSuporte.find({ chamadoId: chamado._id }).sort({ createdAt: 1 }).lean();
  await MensagemSuporte.updateMany(
    { chamadoId: chamado._id, remetenteTipo: "paciente", lidaAdmin: false },
    { $set: { lidaAdmin: true } }
  );
  await ChamadoSuporte.updateOne({ _id: chamado._id }, { $set: { naoLidasAdmin: 0 } });

  return res.json({ chamado, mensagens });
});

export const enviarMensagemAdmin = asyncHandler(async (req, res) => {
  const admin = await obterAdminAutorizado(req, res);
  if (!admin) return;

  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(404).json({ message: "Atendimento não encontrado." });
  }

  const chamado = await ChamadoSuporte.findById(req.params.id);
  if (!chamado) return res.status(404).json({ message: "Atendimento não encontrado." });
  if (chamado.status === "Concluído") return res.status(400).json({ message: "Este atendimento já foi concluído." });

  const texto = String(req.body?.texto || "").trim();
  if (!texto) return res.status(400).json({ message: "A mensagem não pode ser vazia." });

  const mensagem = await MensagemSuporte.create({
    chamadoId: chamado._id,
    remetenteTipo: "admin",
    remetenteId: admin._id,
    texto,
  });

  const atualizacao = {
    $set: { updatedAt: new Date() },
    $inc: { naoLidasPaciente: 1 },
  };
  if (chamado.status === "Aguardando atendimento") {
    atualizacao.$set.status = "Em atendimento";
  }
  await ChamadoSuporte.updateOne({ _id: chamado._id }, atualizacao);

  await criarNotificacao({
    destinatarioId: chamado.pacienteId,
    tipoDestinatario: "PACIENTE",
    titulo: "Resposta do suporte",
    descricao: texto.slice(0, 300),
    tipo: "SUPORTE",
    dados: { chamadoId: chamado._id },
    link: `/suporte/${chamado._id}`,
  });

  return res.status(201).json({ mensagem });
});

export const concluirChamadoAdmin = asyncHandler(async (req, res) => {
  const admin = await obterAdminAutorizado(req, res);
  if (!admin) return;

  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(404).json({ message: "Atendimento não encontrado." });
  }

  const chamado = await ChamadoSuporte.findById(req.params.id);
  if (!chamado) return res.status(404).json({ message: "Atendimento não encontrado." });
  if (chamado.status === "Concluído") return res.status(400).json({ message: "Este atendimento já está concluído." });

  chamado.status = "Concluído";
  chamado.concluidoEm = new Date();
  chamado.concluidoPor = admin._id;
  await chamado.save();

  return res.json({ chamado });
});