import Disponibilidade from "../models/Disponibilidade.js";
import Profissional from "../models/Profissional.js";

const dataValidaFutura = (valor) => {
  const data = new Date(valor);
  return !Number.isNaN(data.getTime()) && data > new Date() ? data : null;
};

export const listarDisponibilidades = async (req, res) => {
  const { profissionalId, clinicaId, data } = req.query;
  const filtro = { status: "DISPONIVEL", dataHora: { $gte: new Date() } };
  if (profissionalId) filtro.profissionalId = profissionalId;
  if (clinicaId) filtro.clinicaId = clinicaId;
  if (data && /^\d{4}-\d{2}-\d{2}$/.test(data)) {
    const inicio = new Date(`${data}T00:00:00.000`);
    const fim = new Date(`${data}T23:59:59.999`);
    filtro.dataHora = { $gte: inicio > new Date() ? inicio : new Date(), $lte: fim };
  }
  const dados = await Disponibilidade.find(filtro).sort({ dataHora: 1 }).lean();
  return res.status(200).json({ total: dados.length, dados });
};

export const cadastrarDisponibilidades = async (req, res) => {
  const profissionalId = req.params.profissionalId;
  if (req.usuario.tipo === "MEDICO" && String(req.usuario.profissionalId) !== String(profissionalId)) {
    return res.status(403).json({ message: "Você só pode cadastrar horários da sua própria agenda." });
  }
  const profissional = await Profissional.findById(profissionalId);
  if (!profissional) return res.status(404).json({ message: "Profissional não encontrado." });
  const horarios = Array.isArray(req.body.horarios) ? req.body.horarios : [];
  if (!horarios.length) return res.status(400).json({ message: "Informe ao menos um horário disponível." });
  if (horarios.some((item) => (item.tipo || "Presencial") === "Telemedicina") && !profissional.atendeTelemedicina) {
    return res.status(400).json({ message: "Ative a telemedicina no seu perfil antes de abrir horários on-line." });
  }
  const documentos = horarios.map((item) => {
    const dataHora = dataValidaFutura(item.dataHora || item);
    if (!dataHora) return null;
    return { profissionalId, clinicaId: profissional.clinicaId, dataHora, tipo: item.tipo || "Presencial" };
  });
  if (documentos.some((item) => !item)) return res.status(400).json({ message: "Todos os horários precisam ser futuros e válidos." });
  const criados = [];
  for (const documento of documentos) {
    const disponibilidade = await Disponibilidade.findOneAndUpdate(
      { profissionalId, dataHora: documento.dataHora },
      { $setOnInsert: documento },
      { new: true, upsert: true }
    );
    criados.push(disponibilidade);
  }
  return res.status(201).json({ total: criados.length, dados: criados });
};

export const removerDisponibilidade = async (req, res) => {
  const disponibilidade = await Disponibilidade.findById(req.params.id);

  if (!disponibilidade) {
    return res.status(404).json({ message: "Horário disponível não encontrado." });
  }

  if (req.usuario.tipo === "MEDICO" && String(req.usuario.profissionalId) !== String(disponibilidade.profissionalId)) {
    return res.status(403).json({ message: "Você só pode remover horários da sua própria agenda." });
  }

  if (disponibilidade.status !== "DISPONIVEL") {
    return res.status(409).json({ message: "Este horário já possui um agendamento e não pode ser removido." });
  }

  await disponibilidade.deleteOne();
  return res.status(200).json({ message: "Horário removido com sucesso." });
};
