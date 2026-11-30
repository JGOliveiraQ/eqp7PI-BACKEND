import Paciente from "../models/Paciente.js";
import Agendamento from "../models/Agendamento.js";
import Profissional from "../models/Profissional.js";
import Clinica from "../models/Clinica.js";
import Especialidade from "../models/Especialidade.js";
import LogAuditoria from "../models/LogAuditoria.js";
import { registrarLog } from "../middlewares/logHelper.js";
import bcrypt from "bcryptjs";

const formatarStatus = (status) => {
  const mapa = {
    Confirmado: "Confirmado",
    Concluido: "Concluído",
    Cancelado: "Cancelado",
  };

  return mapa[status] || status;
};

export const resumoAdministrativo = async (_req, res) => {
  const [totalPacientes, totalAgendamentos, totalProfissionais] = await Promise.all([
    Paciente.countDocuments(),
    Agendamento.countDocuments(),
    Profissional.countDocuments(),
  ]);

  const agendamentosPorStatus = await Agendamento.aggregate([
    { $group: { _id: "$status", total: { $sum: 1 } } },
    { $project: { _id: 0, status: "$_id", total: 1 } },
  ]);

  const especialidadesAtivas = await Profissional.aggregate([
    { $group: { _id: "$especialidade", total: { $sum: 1 } } },
    { $sort: { total: -1, _id: 1 } },
    { $limit: 6 },
  ]);

  const ultimosAgendamentos = await Agendamento.find()
    .sort({ createdAt: -1 })
    .limit(5)
    .populate({ path: "pacienteId", select: "nome email" })
    .populate({ path: "profissionalId", select: "nome especialidade" })
    .lean();

  return res.status(200).json({
    totalPacientes,
    totalAgendamentos,
    totalProfissionais,
    agendamentosPorStatus: agendamentosPorStatus.map((item) => ({
      status: formatarStatus(item.status),
      total: item.total,
    })),
    especialidadesAtivas: especialidadesAtivas.map((item) => ({
      especialidade: item._id,
      totalProfissionais: item.total,
    })),
    ultimosAgendamentos: ultimosAgendamentos.map((agendamento) => ({
      id: agendamento._id,
      paciente: agendamento.pacienteId?.nome || "Paciente",
      profissional: agendamento.profissionalId?.nome || "Profissional",
      especialidade: agendamento.profissionalId?.especialidade || "Geral",
      status: formatarStatus(agendamento.status),
      dataHora: agendamento.dataHora,
      tipo: agendamento.tipo,
    })),
  });
};

export const adminListarClinicas = async (req, res) => {
  const busca = String(req.query.busca || "").trim();
  const filtro = busca
    ? { $or: ["nome", "endereco", "bairro", "cidade", "telefone"].slice(0, 4).map((campo) => ({ [campo]: { $regex: busca, $options: "i" } })) }
    : {};
  const clinicas = await Clinica.find(filtro).sort({ nome: 1 }).lean();
  return res.status(200).json({ total: clinicas.length, dados: clinicas });
};

export const adminCriarClinica = async (req, res) => {
  const campos = ["nome", "endereco", "bairro", "cidade", "telefone"];
  const dados = Object.fromEntries(campos.filter((campo) => req.body[campo] !== undefined).map((campo) => [campo, String(req.body[campo]).trim()]));
  if (!dados.nome || !dados.endereco || !dados.bairro) {
    return res.status(400).json({ message: "nome, endereco e bairro são obrigatórios." });
  }
  const clinica = await Clinica.create(dados);
  await registrarLog(req.usuario?.administradorId, "CRIAR_CLINICA", "CLINICA", { clinicaId: clinica._id, nome: clinica.nome });
  return res.status(201).json(clinica);
};

export const adminAtualizarClinica = async (req, res) => {
  const campos = ["nome", "endereco", "bairro", "cidade", "telefone"];
  const dados = Object.fromEntries(campos.filter((campo) => req.body[campo] !== undefined).map((campo) => [campo, String(req.body[campo]).trim()]));
  const clinica = await Clinica.findByIdAndUpdate(req.params.id, dados, { new: true, runValidators: true });
  if (!clinica) return res.status(404).json({ message: "Clínica não encontrada." });
  await registrarLog(req.usuario?.administradorId, "EDITAR_CLINICA", "CLINICA", { clinicaId: clinica._id, nome: clinica.nome });
  return res.status(200).json(clinica);
};

export const adminListarEspecialidades = async (_req, res) => {
  const especialidades = await Especialidade.find().sort({ nome: 1 }).lean();
  return res.status(200).json({ total: especialidades.length, dados: especialidades });
};

export const adminCriarEspecialidade = async (req, res) => {
  const nome = String(req.body.nome || "").trim();
  if (!nome) return res.status(400).json({ message: "nome é obrigatório." });
  const especialidade = await Especialidade.create({ nome, descricao: String(req.body.descricao || "").trim() });
  await registrarLog(req.usuario?.administradorId, "CRIAR_ESPECIALIDADE", "ESPECIALIDADE", { especialidadeId: especialidade._id, nome: especialidade.nome });
  return res.status(201).json(especialidade);
};

export const adminCriarMedico = async (req, res) => {
  const { nome, email, senha, crm, especialidade, clinicaId, bio, fotoUrl, atendeTelemedicina } = req.body;
  if (![nome, email, senha, crm, especialidade, clinicaId].every(Boolean)) {
    return res.status(400).json({ message: "nome, email, senha, crm, especialidade e clinicaId são obrigatórios." });
  }
  const clinica = await Clinica.findById(clinicaId);
  if (!clinica) return res.status(400).json({ message: "Clínica informada não existe." });
  const profissional = await Profissional.create({
    nome: String(nome).trim(), email: String(email).trim().toLowerCase(), senha: await bcrypt.hash(String(senha), 10),
    crm: String(crm).trim(), especialidade: String(especialidade).trim(), clinicaId,
    bio: String(bio || "").trim(), fotoUrl: String(fotoUrl || "").trim(), atendeTelemedicina: Boolean(atendeTelemedicina)
  });
  await registrarLog(req.usuario?.administradorId, "CRIAR_MEDICO", "PROFISSIONAL", { profissionalId: profissional._id, nome: profissional.nome, crm: profissional.crm });
  const profissionalPublico = profissional.toObject();
  delete profissionalPublico.senha;
  return res.status(201).json({ message: "Profissional cadastrado com sucesso.", profissional: profissionalPublico });
};

export const adminAtualizarMedico = async (req, res) => {
  const campos = ["nome", "crm", "especialidade", "clinicaId", "bio", "fotoUrl", "atendeTelemedicina"];
  const dados = Object.fromEntries(campos.filter((campo) => req.body[campo] !== undefined).map((campo) => [campo, req.body[campo]]));
  if (dados.clinicaId && !(await Clinica.exists({ _id: dados.clinicaId }))) {
    return res.status(400).json({ message: "Clínica informada não existe." });
  }
  if (req.body.senha) dados.senha = await bcrypt.hash(String(req.body.senha), 10);
  const profissional = await Profissional.findByIdAndUpdate(req.params.id, dados, { new: true, runValidators: true }).select("-senha");
  if (!profissional) return res.status(404).json({ message: "Profissional não encontrado." });
  await registrarLog(req.usuario?.administradorId, "EDITAR_MEDICO", "PROFISSIONAL", { profissionalId: profissional._id, nome: profissional.nome });
  return res.status(200).json({ message: "Profissional atualizado com sucesso.", profissional });
};

export const adminListarLogs = async (_req, res) => {
  const logs = await LogAuditoria.find()
    .sort({ createdAt: -1 })
    .limit(100)
    .populate({ path: "usuario", select: "nome email" })
    .lean();
  return res.status(200).json({ total: logs.length, dados: logs });
};
