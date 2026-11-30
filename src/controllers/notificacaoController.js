import Notificacao from "../models/Notificacao.js";
import PushSubscription from "../models/PushSubscription.js";
import { enviarNotificacaoGeral } from "../utils/notificacaoHelper.js";

const destinatario = (req) => req.usuario.tipo === "MEDICO"
  ? { destinatarioId: req.usuario.profissionalId, tipoDestinatario: "MEDICO" }
  : { destinatarioId: req.usuario.pacienteId, tipoDestinatario: "PACIENTE" };

export const listarNotificacoes = async (req, res) => {
  const filtro = destinatario(req);
  const notificacoes = await Notificacao.find(filtro).sort({ createdAt: -1 }).limit(50).lean();
  return res.status(200).json({ notificacoes, naoLidas: notificacoes.filter((item) => !item.lidaEm).length });
};

export const obterNotificacao = async (req, res) => {
  const filtro = { _id: req.params.id, ...destinatario(req) };
  const notificacao = await Notificacao.findOne(filtro).lean();
  if (!notificacao) return res.status(404).json({ message: "Notificação não encontrada." });
  if (!notificacao.lidaEm) {
    await Notificacao.updateOne({ _id: notificacao._id }, { $set: { lidaEm: new Date() } });
    notificacao.lidaEm = new Date();
  }
  return res.status(200).json({ notificacao });
};

export const marcarTodasComoLidas = async (req, res) => {
  const filtro = { ...destinatario(req), lidaEm: null };
  await Notificacao.updateMany(filtro, { $set: { lidaEm: new Date() } });
  return res.status(200).json({ message: "Notificações marcadas como lidas." });
};

export const marcarComoLida = async (req, res) => {
  const notificacao = await Notificacao.findOneAndUpdate({ _id: req.params.id, ...destinatario(req) }, { $set: { lidaEm: new Date() } }, { new: true });
  if (!notificacao) return res.status(404).json({ message: "Notificação não encontrada." });
  return res.status(200).json({ notificacao });
};

export const registrarPushSubscription = async (req, res) => {
  const { endpoint, keys } = req.body || {};
  if (!endpoint || !keys?.p256dh || !keys?.auth) {
    return res.status(400).json({ message: "Dados de inscrição inválidos." });
  }

  const info = destinatario(req);
  await PushSubscription.findOneAndUpdate(
    { endpoint },
    {
      destinatarioId: info.destinatarioId,
      tipoDestinatario: info.tipoDestinatario,
      endpoint,
      keys: { p256dh: keys.p256dh, auth: keys.auth },
    },
    { upsert: true, new: true }
  );

  return res.status(201).json({ message: "Notificações ativadas." });
};

export const removerPushSubscription = async (req, res) => {
  const { endpoint } = req.body || {};
  if (endpoint) await PushSubscription.deleteOne({ endpoint });
  return res.status(200).json({ message: "Inscrição removida." });
};

export const enviarNotificacaoGeralAdmin = async (req, res) => {
  const { titulo, descricao, destinatarios } = req.body || {};
  if (!titulo || !descricao) return res.status(400).json({ message: "Título e descrição são obrigatórios." });
  if (!["pacientes", "medicos", "todos"].includes(destinatarios)) {
    return res.status(400).json({ message: "Destinatários inválidos." });
  }

  const total = await enviarNotificacaoGeral({
    titulo: String(titulo).trim().slice(0, 120),
    descricao: String(descricao).trim().slice(0, 500),
    destinatarios,
    criadoPor: req.usuario?.administradorId,
  });

  return res.status(201).json({ message: `Notificação enviada para ${total} usuário(s).`, total });
};

export const obterChavePublicaPush = async (_req, res) => {
  return res.status(200).json({ publicKey: process.env.VAPID_PUBLIC_KEY || "" });
};