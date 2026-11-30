import Notificacao from "../models/Notificacao.js";
import PushSubscription from "../models/PushSubscription.js";
import Paciente from "../models/Paciente.js";
import * as webpush from "web-push";

if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || "mailto:contato@sauderecife.test",
    process.env.VAPID_PUBLIC_KEY,
    process.env.VAPID_PRIVATE_KEY
  );
}

export async function enviarPush(destinatarioId, tipoDestinatario, payload) {
  if (!process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) return;

  const subscriptions = await PushSubscription.find({ destinatarioId, tipoDestinatario }).lean();
  await Promise.all(subscriptions.map(async (subscription) => {
    try {
      await webpush.sendNotification(
        {
          endpoint: subscription.endpoint,
          keys: { p256dh: subscription.keys.p256dh, auth: subscription.keys.auth },
        },
        JSON.stringify(payload)
      );
    } catch (error) {
      if (error?.statusCode === 404 || error?.statusCode === 410) {
        await PushSubscription.deleteOne({ _id: subscription._id });
      }
    }
  }));
}

export async function criarNotificacao({ destinatarioId, tipoDestinatario, titulo, descricao, tipo = "GERAL", dados = {}, link = "/notificacoes", criadoPor = null }) {
  if (tipoDestinatario === "PACIENTE") {
    const paciente = await Paciente.findById(destinatarioId).select("preferenciasPrivacidade").lean();
    const preferencias = paciente?.preferenciasPrivacidade || {};
    const chavePorTipo = {
      AGENDAMENTO: "notificacoesAgendamento",
      LEMBRETE: "lembretesConsulta",
      SUPORTE: "notificacoesSuporte",
    };
    const chave = chavePorTipo[tipo] || "notificacoesGerais";
    if (preferencias[chave] === false) return null;
  }

  const notificacao = await Notificacao.create({
    destinatarioId,
    tipoDestinatario,
    titulo,
    descricao,
    tipo,
    dados,
    link,
    criadoPor,
  });

  await enviarPush(destinatarioId, tipoDestinatario, {
    title: titulo,
    body: descricao,
    data: { url: link, id: String(notificacao._id), ...dados },
  });

  return notificacao;
}

export async function enviarNotificacaoGeral({ titulo, descricao, destinatarios, criadoPor }) {
  const [{ default: Paciente }, { default: Profissional }] = await Promise.all([
    import("../models/Paciente.js"),
    import("../models/Profissional.js"),
  ]);

  const usuarios = [];
  if (destinatarios === "pacientes" || destinatarios === "todos") {
    const pacientes = await Paciente.find({}).select("_id").lean();
    usuarios.push(...pacientes.map((paciente) => ({ id: paciente._id, tipo: "PACIENTE" })));
  }
  if (destinatarios === "medicos" || destinatarios === "todos") {
    const medicos = await Profissional.find({}).select("_id").lean();
    usuarios.push(...medicos.map((medico) => ({ id: medico._id, tipo: "MEDICO" })));
  }

  await Promise.all(usuarios.map((usuario) => criarNotificacao({
    destinatarioId: usuario.id,
    tipoDestinatario: usuario.tipo,
    titulo,
    descricao,
    tipo: "GERAL",
    dados: {},
    link: "/notificacoes",
    criadoPor,
  })));

  return usuarios.length;
}