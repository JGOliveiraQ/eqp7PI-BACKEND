import Agendamento from "../models/Agendamento.js";
import Disponibilidade from "../models/Disponibilidade.js";
import Profissional from "../models/Profissional.js";
import Avaliacao from "../models/Avaliacao.js";
import Prontuario from "../models/Prontuario.js";
import { criarNotificacao } from "../utils/notificacaoHelper.js";

const obterPacienteId = (req) => req.usuario?.pacienteId || req.usuario?._id || req.usuario?.id;

const validarDataFutura = (dataHora) => {
  const data = new Date(dataHora);

  if (Number.isNaN(data.getTime())) {
    return { valido: false, mensagem: "Data e hora inválidas." };
  }

  if (data <= new Date()) {
    return { valido: false, mensagem: "A data e hora do agendamento devem ser futuras." };
  }

  return { valido: true, data };
};

export const criarAgendamento = async (req, res) => {
  try {
    const pacienteId = obterPacienteId(req);

    if (!pacienteId) {
      return res.status(401).json({ message: "Paciente não identificado no token de autenticação." });
    }

    const { profissionalId, clinicaId, dataHora, tipo, instrucoes } = req.body;

    if (!profissionalId || !clinicaId || !dataHora) {
      return res.status(400).json({ message: "profissionalId, clinicaId e dataHora são obrigatórios." });
    }

    const validacao = validarDataFutura(dataHora);
    if (!validacao.valido) {
      return res.status(400).json({ message: validacao.mensagem });
    }

    const profissional = await Profissional.findById(profissionalId);
    if (!profissional || String(profissional.clinicaId) !== String(clinicaId)) {
      return res.status(400).json({ message: "Profissional ou clínica inválidos para este agendamento." });
    }

    const disponibilidade = await Disponibilidade.findOneAndUpdate(
      { profissionalId, clinicaId, dataHora: validacao.data, status: "DISPONIVEL" },
      { $set: { status: "RESERVADO" } },
      { new: true }
    );
    if (!disponibilidade) {
      return res.status(409).json({
        message: "Este horário não está disponível para este profissional."
      });
    }

    if (tipo && tipo !== disponibilidade.tipo) {
      await Disponibilidade.findByIdAndUpdate(disponibilidade._id, { status: "DISPONIVEL" });
      return res.status(400).json({ message: "A modalidade escolhida não corresponde a este horário disponível." });
    }

    if (disponibilidade.tipo === "Telemedicina" && !profissional.atendeTelemedicina) {
      await Disponibilidade.findByIdAndUpdate(disponibilidade._id, { status: "DISPONIVEL" });
      return res.status(400).json({ message: "Este profissional não atende por telemedicina." });
    }

    let agendamento;
    try {
      agendamento = await Agendamento.create({
        pacienteId, profissionalId, clinicaId, dataHora: validacao.data,
        tipo: disponibilidade.tipo, instrucoes: instrucoes || "", status: "Confirmado"
      });
    } catch (error) {
      await Disponibilidade.findByIdAndUpdate(disponibilidade._id, { status: "DISPONIVEL" });
      throw error;
    }

    await criarNotificacao({
      destinatarioId: pacienteId,
      tipoDestinatario: "PACIENTE",
      titulo: "Agendamento confirmado",
      descricao: `Sua consulta com ${profissional.nome} foi agendada para ${validacao.data.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}.`,
      tipo: "AGENDAMENTO",
      dados: { agendamentoId: agendamento._id },
      link: "/meus-agendamentos",
    });

    await criarNotificacao({
      destinatarioId: profissionalId,
      tipoDestinatario: "MEDICO",
      titulo: "Novo agendamento",
      descricao: `Um paciente agendou uma consulta na sua agenda para ${validacao.data.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}.`,
      tipo: "AGENDAMENTO",
      dados: { agendamentoId: agendamento._id },
      link: "/profissional/agenda",
    });
    return res.status(201).json(agendamento);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "Este horário não está mais disponível para este profissional."
      });
    }
    throw error;
  }
};

export const listarAgendamentosPaciente = async (req, res) => {
    const pacienteId = obterPacienteId(req);

    if (!pacienteId) {
      return res.status(401).json({ message: "Paciente não identificado no token de autenticação." });
    }

    const { filtro } = req.query;
    const query = { pacienteId };
    const agora = new Date();

    if (filtro === "proximos") {
      query.dataHora = { $gte: agora };
    }

    if (filtro === "historico") {
      query.dataHora = { $lt: agora };
    }

    const agendamentos = await Agendamento.find(query)
      .populate("profissionalId", "nome especialidade crm fotoUrl")
      .populate("clinicaId", "nome endereco bairro cidade telefone")
      .sort({ dataHora: filtro === "historico" ? -1 : 1 }).lean();

    const ids = agendamentos.map((agendamento) => agendamento._id);
    const [avaliacoes, prontuarios] = await Promise.all([
      Avaliacao.find({ agendamentoId: { $in: ids }, pacienteId }).select("agendamentoId nota comentario createdAt").lean(),
      Prontuario.find({ agendamentoId: { $in: ids } }).select("agendamentoId conduta retornoEmDias updatedAt").lean()
    ]);
    const avaliacaoPorAgendamento = new Map(avaliacoes.map((avaliacao) => [String(avaliacao.agendamentoId), avaliacao]));
    const prontuarioPorAgendamento = new Map(prontuarios.map((prontuario) => [String(prontuario.agendamentoId), prontuario]));

    return res.status(200).json(agendamentos.map((agendamento) => ({
      ...agendamento,
      avaliacao: avaliacaoPorAgendamento.get(String(agendamento._id)) || null,
      resumoAtendimento: agendamento.status === "Concluido" ? prontuarioPorAgendamento.get(String(agendamento._id)) || null : null
    })));
};

export const avaliarAgendamento = async (req, res) => {
  const pacienteId = obterPacienteId(req);
  const nota = Number(req.body.nota);
  const comentario = req.body.comentario === undefined ? "" : String(req.body.comentario).trim();
  if (!Number.isInteger(nota) || nota < 1 || nota > 5) return res.status(400).json({ message: "Informe uma nota de 1 a 5 estrelas." });
  if (comentario.length > 500) return res.status(400).json({ message: "O comentário pode ter no máximo 500 caracteres." });
  const agendamento = await Agendamento.findOne({ _id: req.params.id, pacienteId });
  if (!agendamento) return res.status(404).json({ message: "Agendamento não encontrado." });
  if (agendamento.status !== "Concluido") return res.status(400).json({ message: "A avaliação só pode ser enviada após a conclusão da consulta." });
  const existente = await Avaliacao.findOne({ agendamentoId: agendamento._id });
  if (existente) return res.status(409).json({ message: "Esta consulta já foi avaliada." });
  const avaliacao = await Avaliacao.create({ agendamentoId: agendamento._id, pacienteId, profissionalId: agendamento.profissionalId, nota, comentario });
  await criarNotificacao({ destinatarioId: agendamento.profissionalId, tipoDestinatario: "MEDICO", titulo: "Nova avaliação recebida", descricao: "Um paciente avaliou uma consulta concluída.", tipo: "AVALIACAO", dados: { agendamentoId: agendamento._id }, link: "/profissional/agenda" });
  return res.status(201).json({ message: "Avaliação enviada. Obrigado pelo seu feedback!", avaliacao });
};

export const listarAgendamentosProfissional = async (req, res) => {
  const profissionalId = req.usuario?.profissionalId;
  if (!profissionalId) return res.status(401).json({ message: "Profissional não identificado no token." });
  const agendamentos = await Agendamento.find({ profissionalId })
    .populate("pacienteId", "nome cpf email telefone dataNascimento fotoUrl")
    .populate("clinicaId", "nome endereco bairro")
    .sort({ dataHora: 1 });
  return res.status(200).json(agendamentos);
};

export const reagendarAgendamento = async (req, res) => {
    const pacienteId = obterPacienteId(req);
    const { id } = req.params;
    const { dataHora, tipo, instrucoes } = req.body;

    if (!dataHora) {
      return res.status(400).json({ message: "A nova dataHora é obrigatória." });
    }

    const agendamento = await Agendamento.findOne({ _id: id, pacienteId });

    if (!agendamento) {
      return res.status(404).json({ message: "Agendamento não encontrado." });
    }

    if (agendamento.status === "Cancelado") {
      return res.status(400).json({ message: "Não é possível reagendar um agendamento cancelado." });
    }

    const validacao = validarDataFutura(dataHora);
    if (!validacao.valido) {
      return res.status(400).json({ message: validacao.mensagem });
    }

    const novaDisponibilidade = await Disponibilidade.findOneAndUpdate(
      { profissionalId: agendamento.profissionalId, clinicaId: agendamento.clinicaId, dataHora: validacao.data, status: "DISPONIVEL" },
      { $set: { status: "RESERVADO" } },
      { new: true }
    );
    if (!novaDisponibilidade) {
      return res.status(409).json({ message: "Novo horário indisponível para este profissional." });
    }
    try {
      const dataAnterior = agendamento.dataHora;
      agendamento.dataHora = validacao.data;
      agendamento.tipo = tipo || novaDisponibilidade.tipo;
      agendamento.instrucoes = instrucoes ?? agendamento.instrucoes;
      await agendamento.save();
      await Disponibilidade.updateOne({ profissionalId: agendamento.profissionalId, dataHora: dataAnterior }, { $set: { status: "DISPONIVEL" } });
    } catch (error) {
      await Disponibilidade.findByIdAndUpdate(novaDisponibilidade._id, { status: "DISPONIVEL" });
      throw error;
    }

    return res.status(200).json({ message: "Agendamento reagendado com sucesso.", agendamento });
};

export const cancelarAgendamento = async (req, res) => {
    const pacienteId = obterPacienteId(req);
    const { id } = req.params;

    const agendamento = await Agendamento.findOne({ _id: id, pacienteId });

    if (!agendamento) {
      return res.status(404).json({ message: "Agendamento não encontrado." });
    }

    if (agendamento.status === "Cancelado") {
      return res.status(400).json({ message: "Este agendamento já está cancelado." });
    }

    agendamento.status = "Cancelado";
    await agendamento.save();
    await Disponibilidade.updateOne({ profissionalId: agendamento.profissionalId, dataHora: agendamento.dataHora }, { $set: { status: "DISPONIVEL" } });
    await criarNotificacao({ destinatarioId: agendamento.profissionalId, tipoDestinatario: "MEDICO", titulo: "Consulta cancelada", descricao: "Um paciente cancelou uma consulta da sua agenda.", tipo: "CANCELAMENTO", dados: { agendamentoId: agendamento._id }, link: "/profissional/agenda" });

    return res.status(200).json({
      message: "Agendamento cancelado com sucesso.",
      agendamento
    });
};

