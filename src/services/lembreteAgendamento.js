import cron from "node-cron";
import Agendamento from "../models/Agendamento.js";
import { criarNotificacao } from "../utils/notificacaoHelper.js";

export function iniciarLembretesAgendamento() {
  cron.schedule("*/5 * * * *", async () => {
    try {
      const agora = new Date();
      const inicio = new Date(agora.getTime() + 50 * 60 * 1000);
      const fim = new Date(agora.getTime() + 70 * 60 * 1000);

      const agendamentos = await Agendamento.find({
        status: "Confirmado",
        lembreteEnviado: false,
        dataHora: { $gte: inicio, $lte: fim },
      })
        .populate("pacienteId", "nome")
        .populate("profissionalId", "nome");

      for (const agendamento of agendamentos) {
        const dataHora = new Date(agendamento.dataHora).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

        await criarNotificacao({
          destinatarioId: agendamento.pacienteId._id,
          tipoDestinatario: "PACIENTE",
          titulo: "Lembrete de consulta",
          descricao: `Sua consulta com ${agendamento.profissionalId.nome} é em 1 hora (${dataHora}).`,
          tipo: "LEMBRETE",
          dados: { agendamentoId: agendamento._id },
          link: "/meus-agendamentos",
        });

        await criarNotificacao({
          destinatarioId: agendamento.profissionalId._id,
          tipoDestinatario: "MEDICO",
          titulo: "Lembrete de consulta",
          descricao: `Consulta com ${agendamento.pacienteId.nome} em 1 hora (${dataHora}).`,
          tipo: "LEMBRETE",
          dados: { agendamentoId: agendamento._id },
          link: "/profissional/agenda",
        });

        agendamento.lembreteEnviado = true;
        await agendamento.save();
      }
    } catch (error) {
      console.error("Erro ao processar lembretes de agendamento:", error);
    }
  });
}