import bcrypt from "bcryptjs";
import Agendamento from "../models/Agendamento.js";
import Paciente from "../models/Paciente.js";
import Profissional from "../models/Profissional.js";
import Prontuario from "../models/Prontuario.js";
import Notificacao from "../models/Notificacao.js";

const medicoDaSessao = (req) => req.usuario?.profissionalId;

const buscarAgendamentoDoMedico = async (req, id) => {
  const agendamento = await Agendamento.findOne({ _id: id, profissionalId: medicoDaSessao(req) })
    .populate("pacienteId", "nome cpf email telefone dataNascimento dadosSaude fotoUrl")
    .populate("clinicaId", "nome endereco bairro cidade telefone");
  if (!agendamento) {
    const error = new Error("Consulta não encontrada.");
    error.statusCode = 404;
    throw error;
  }
  return agendamento;
};

export const obterMeuPerfil = async (req, res) => {
  const profissional = await Profissional.findById(medicoDaSessao(req)).populate("clinicaId", "nome endereco bairro cidade telefone").select("-senha");
  if (!profissional) return res.status(404).json({ message: "Profissional não encontrado." });
  return res.status(200).json({ profissional });
};

export const atualizarMeuPerfil = async (req, res) => {
  const profissional = await Profissional.findById(medicoDaSessao(req));
  if (!profissional) return res.status(404).json({ message: "Profissional não encontrado." });
  const campos = ["nome", "bio", "fotoUrl"];
  campos.forEach((campo) => { if (req.body[campo] !== undefined) profissional[campo] = String(req.body[campo]).trim(); });
  if (req.body.email !== undefined) {
    const email = String(req.body.email).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ message: "E-mail inválido." });
    const emailEmUso = await Profissional.exists({ email, _id: { $ne: profissional._id } });
    if (emailEmUso) return res.status(409).json({ message: "E-mail já cadastrado." });
    profissional.email = email;
  }
  if (req.body.preferenciasPrivacidade !== undefined) {
    const prefs = req.body.preferenciasPrivacidade;
    const campos = ["ocultarDetalhesNotificacoes", "notificacoesAgendamento", "lembretesConsulta", "notificacoesSuporte"];
    if (campos.some((campo) => prefs[campo] !== undefined && typeof prefs[campo] !== "boolean")) {
      return res.status(400).json({ message: "Preferências de privacidade inválidas." });
    }
    if (!profissional.preferenciasPrivacidade) profissional.preferenciasPrivacidade = {};
    campos.forEach((campo) => { if (prefs[campo] !== undefined) profissional.preferenciasPrivacidade[campo] = prefs[campo]; });
  }
  if (req.body.preferenciasAcessibilidade !== undefined) {
    const prefs = req.body.preferenciasAcessibilidade;
    if (prefs.temaEscuro !== undefined && typeof prefs.temaEscuro !== "boolean") {
      return res.status(400).json({ message: "Preferências de acessibilidade inválidas." });
    }
    const modos = ["padrao", "daltonismo_vermelho_verde", "daltonismo_azul_amarelo", "baixa_visao", "alto_contraste"];
    if (prefs.modoVisao !== undefined && !modos.includes(prefs.modoVisao)) {
      return res.status(400).json({ message: "Modo de visão inválido." });
    }
    if (!profissional.preferenciasAcessibilidade) profissional.preferenciasAcessibilidade = {};
    if (prefs.temaEscuro !== undefined) profissional.preferenciasAcessibilidade.temaEscuro = prefs.temaEscuro;
    if (prefs.modoVisao !== undefined) profissional.preferenciasAcessibilidade.modoVisao = prefs.modoVisao;
  }
  if (req.body.atendeTelemedicina !== undefined) profissional.atendeTelemedicina = Boolean(req.body.atendeTelemedicina);
  if (req.body.senha) profissional.senha = await bcrypt.hash(String(req.body.senha), 10);
  await profissional.save();
  return res.status(200).json({ message: "Perfil atualizado com sucesso.", profissional: await profissional.populate("clinicaId", "nome endereco bairro cidade telefone") });
};

export const obterDetalheConsulta = async (req, res) => {
  const agendamento = await buscarAgendamentoDoMedico(req, req.params.id);
  const prontuario = await Prontuario.findOne({ agendamentoId: agendamento._id });
  return res.status(200).json({ agendamento, prontuario });
};

export const atualizarStatusConsulta = async (req, res) => {
  const { status } = req.body;
  if (!["Em andamento", "Concluido"].includes(status)) return res.status(400).json({ message: "Status de consulta inválido." });
  const agendamento = await buscarAgendamentoDoMedico(req, req.params.id);
  if (agendamento.status === "Cancelado") return res.status(400).json({ message: "Uma consulta cancelada não pode ser alterada." });
  agendamento.status = status;
  await agendamento.save();
  if (status === "Concluido") {
    await Notificacao.create({
      destinatarioId: agendamento.pacienteId._id,
      tipoDestinatario: "PACIENTE",
      titulo: "Consulta concluída",
      descricao: "Seu atendimento foi concluído. Veja as orientações e avalie sua experiência.",
      link: `/detalhes-consulta?id=${agendamento._id}`
    });
  }
  return res.status(200).json({ message: "Status atualizado.", agendamento });
};

export const salvarProntuario = async (req, res) => {
  const agendamento = await buscarAgendamentoDoMedico(req, req.params.id);
  const campos = ["queixaPrincipal", "anamnese", "hipoteseDiagnostica", "conduta"];
  const dados = Object.fromEntries(campos.map((campo) => [campo, String(req.body[campo] || "").trim()]));
  const retornoEmDias = req.body.retornoEmDias === null || req.body.retornoEmDias === undefined || req.body.retornoEmDias === "" ? null : Number(req.body.retornoEmDias);
  if (retornoEmDias !== null && (!Number.isInteger(retornoEmDias) || retornoEmDias < 1 || retornoEmDias > 365)) return res.status(400).json({ message: "Informe um prazo de retorno entre 1 e 365 dias." });
  const prontuario = await Prontuario.findOneAndUpdate(
    { agendamentoId: agendamento._id },
    { $set: { ...dados, retornoEmDias, profissionalId: medicoDaSessao(req), pacienteId: agendamento.pacienteId._id } },
    { new: true, upsert: true, runValidators: true }
  );
  return res.status(200).json({ message: "Prontuário salvo com sucesso.", prontuario });
};

export const obterPacienteDoMedico = async (req, res) => {
  const possuiVinculo = await Agendamento.exists({ profissionalId: medicoDaSessao(req), pacienteId: req.params.id });
  if (!possuiVinculo) return res.status(404).json({ message: "Paciente não encontrado na sua agenda." });
  const paciente = await Paciente.findById(req.params.id).select("nome cpf email telefone dataNascimento dadosSaude fotoUrl");
  const consultas = await Agendamento.find({ profissionalId: medicoDaSessao(req), pacienteId: req.params.id }).sort({ dataHora: -1 });
  return res.status(200).json({ paciente, consultas });
};
