import Notificacao from "../models/Notificacao.js";

const destinatario = (req) => req.usuario.tipo === "MEDICO"
  ? { destinatarioId: req.usuario.profissionalId, tipoDestinatario: "MEDICO" }
  : { destinatarioId: req.usuario.pacienteId, tipoDestinatario: "PACIENTE" };

export const listarNotificacoes = async (req, res) => {
  const filtro = destinatario(req);
  const notificacoes = await Notificacao.find(filtro).sort({ createdAt: -1 }).limit(50).lean();
  return res.status(200).json({ notificacoes, naoLidas: notificacoes.filter((item) => !item.lidaEm).length });
};

export const marcarTodasComoLidas = async (req, res) => {
  const filtro = { ...destinatario(req), lidaEm: null };
  await Notificacao.updateMany(filtro, { $set: { lidaEm: new Date() } });
  return res.status(200).json({ message: "Notificações marcadas como lidas." });
};

export const marcarComoLida = async (req, res) => {
  const notificacao = await Notificacao.findOneAndUpdate({ _id: req.params.id, ...destinatario(req) }, { $set: { lidaEm: new Date() }, }, { new: true });
  if (!notificacao) return res.status(404).json({ message: "Notificação não encontrada." });
  return res.status(200).json({ notificacao });
};
