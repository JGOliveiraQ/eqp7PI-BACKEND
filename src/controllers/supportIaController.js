import { GoogleGenAI } from "@google/genai";
import mongoose from "mongoose";
import ChamadoSuporte from "../models/ChamadoSuporte.js";
import MensagemSuporte from "../models/MensagemSuporte.js";
import Administrador from "../models/Administrador.js";

const asyncHandler = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);

const extrairTextoModelo = (response) => {
  if (typeof response?.text === "string" && response.text.trim()) return response.text;
  const texto = response?.candidates?.[0]?.content?.parts?.map((part) => part?.text).filter(Boolean).join("\n");
  return texto?.trim() || "";
};

const limparJsonTexto = (texto) => {
  if (!texto) return "{}";
  const textoSemFences = texto.replace(/```json|```/gi, "").trim();
  const indiceInicial = textoSemFences.indexOf("{");
  const indiceFinal = textoSemFences.lastIndexOf("}");
  if (indiceInicial !== -1 && indiceFinal !== -1 && indiceFinal > indiceInicial) {
    return textoSemFences.slice(indiceInicial, indiceFinal + 1);
  }
  return textoSemFences;
};

const comTimeout = (promise, timeoutMs) => {
  let timer;
  return Promise.race([
    promise.finally(() => clearTimeout(timer)),
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error("Tempo limite da IA excedido.")), timeoutMs);
    }),
  ]);
};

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

const categoriasValidas = ["Agendamento", "Conta e Acesso", "Consultas", "Aplicativo", "Perfil", "Outros"];
const prioridadesValidas = ["Baixa", "Média", "Alta"];

const normalizarCategoria = (valor) => (categoriasValidas.includes(valor) ? valor : "Outros");
const normalizarPrioridade = (valor) => (prioridadesValidas.includes(valor) ? valor : "Média");

const fallbackAnaliseChamado = (descricao) => {
  const texto = String(descricao).toLowerCase();
  let categoria = "Outros";
  if (["agend", "consulta", "horario", "horário"].some((termo) => texto.includes(termo))) categoria = "Agendamento";
  else if (["senha", "login", "acesso", "conta"].some((termo) => texto.includes(termo))) categoria = "Conta e Acesso";
  else if (["perfil", "foto", "dados"].some((termo) => texto.includes(termo))) categoria = "Perfil";
  else if (["erro", "bug", "app", "tela"].some((termo) => texto.includes(termo))) categoria = "Aplicativo";

  return {
    titulo: String(descricao).trim().slice(0, 80) || "Atendimento de suporte",
    categoria,
    resumo: String(descricao).trim(),
    orientacoes: [
      "Verifique se as informações do aplicativo estão atualizadas.",
      "Se o problema persistir, abra o atendimento para falar com nossa equipe.",
    ],
  };
};

export const analisarChamadoPaciente = asyncHandler(async (req, res) => {
  const descricao = String(req.body?.descricao || "").trim();
  if (!descricao) return res.status(400).json({ message: "A descrição é obrigatória." });

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(200).json(fallbackAnaliseChamado(descricao));

  const ai = new GoogleGenAI({ apiKey });
  const prompt = `Você é um assistente de suporte do aplicativo Saúde Recife.
Responda SOMENTE em JSON válido, sem markdown e sem texto extra.

Objetivo: analisar a descrição de um problema relatado por um paciente e organizar o chamado.

Instruções rígidas:
- Retorne um objeto JSON com exatamente estes campos:
  {
    "titulo": "...",
    "categoria": "Agendamento|Conta e Acesso|Consultas|Aplicativo|Perfil|Outros",
    "resumo": "...",
    "orientacoes": ["...", "..."]
  }
- titulo deve ser curto e objetivo, em português do Brasil.
- categoria deve ser uma das opções listadas.
- resumo deve reorganizar a descrição de forma clara, sem inventar informações.
- orientacoes deve conter de 2 a 4 orientações simples e seguras para o paciente tentar resolver o problema.
- Não afirme que o problema foi resolvido.
- Não invente dados do paciente.
- A descrição do paciente é: "${descricao.replace(/"/g, "'")}"`;

  let response;
  try {
    response = await comTimeout(ai.models.generateContent({ model: "gemini-3.6-flash", contents: prompt }), 7500);
  } catch {
    return res.status(200).json(fallbackAnaliseChamado(descricao));
  }

  const textoResposta = extrairTextoModelo(response);
  let resultado;
  try {
    resultado = JSON.parse(limparJsonTexto(textoResposta));
  } catch {
    return res.status(200).json(fallbackAnaliseChamado(descricao));
  }

  return res.status(200).json({
    titulo: String(resultado.titulo || fallbackAnaliseChamado(descricao).titulo).trim().slice(0, 120),
    categoria: normalizarCategoria(String(resultado.categoria || "Outros").trim()),
    resumo: String(resultado.resumo || descricao).trim().slice(0, 2000),
    orientacoes: Array.isArray(resultado.orientacoes) && resultado.orientacoes.length
      ? resultado.orientacoes.map((item) => String(item).trim()).filter(Boolean).slice(0, 6)
      : fallbackAnaliseChamado(descricao).orientacoes,
  });
});

export const sugerirSolucoesPaciente = asyncHandler(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(404).json({ message: "Atendimento não encontrado." });
  }

  const chamado = await ChamadoSuporte.findOne({ _id: req.params.id, pacienteId: req.usuario?.pacienteId });
  if (!chamado) return res.status(404).json({ message: "Atendimento não encontrado." });

  const mensagens = await MensagemSuporte.find({ chamadoId: chamado._id }).sort({ createdAt: 1 }).lean();
  const contexto = mensagens.map((mensagem) => `${mensagem.remetenteTipo}: ${mensagem.texto}`).join("\n");
  const orConditions = [];
  if (chamado.categoria) orConditions.push({ categoria: chamado.categoria });
  if (chamado.aiCategoria) orConditions.push({ aiCategoria: chamado.aiCategoria });

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(200).json({
      orientacoes: [
        "Revise as informações enviadas e tente novamente.",
        "Se o problema continuar, aguarde a resposta da nossa equipe.",
      ],
    });
  }

  const ai = new GoogleGenAI({ apiKey });
  const prompt = `Você é um assistente de suporte do aplicativo Saúde Recife.
Responda SOMENTE em JSON válido, sem markdown e sem texto extra.

Objetivo: sugerir orientações para o paciente com base no histórico do atendimento.

Instruções rígidas:
- Retorne um objeto JSON com exatamente este campo:
  {
    "orientacoes": ["...", "..."]
  }
- Forneça de 2 a 4 orientações curtas, claras e seguras.
- Não afirme que o problema foi resolvido.
- Não invente informações.
- Histórico do atendimento:
${contexto || chamado.resumo || chamado.assunto}`;

  let response;
  try {
    response = await comTimeout(ai.models.generateContent({ model: "gemini-3.6-flash", contents: prompt }), 7500);
  } catch {
    return res.status(200).json({
      orientacoes: [
        "Revise as informações enviadas e tente novamente.",
        "Se o problema continuar, aguarde a resposta da nossa equipe.",
      ],
    });
  }

  let resultado;
  try {
    resultado = JSON.parse(limparJsonTexto(extrairTextoModelo(response)));
  } catch {
    return res.status(200).json({
      orientacoes: [
        "Revise as informações enviadas e tente novamente.",
        "Se o problema continuar, aguarde a resposta da nossa equipe.",
      ],
    });
  }

  return res.status(200).json({
    orientacoes: Array.isArray(resultado.orientacoes) && resultado.orientacoes.length
      ? resultado.orientacoes.map((item) => String(item).trim()).filter(Boolean).slice(0, 6)
      : ["Revise as informações enviadas e tente novamente."],
  });
});

export const assistenciaAdminChamado = asyncHandler(async (req, res) => {
  const admin = await obterAdminAutorizado(req, res);
  if (!admin) return;

  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(404).json({ message: "Atendimento não encontrado." });
  }

  const chamado = await ChamadoSuporte.findById(req.params.id).populate("pacienteId", "nome email");
  if (!chamado) return res.status(404).json({ message: "Atendimento não encontrado." });

  const mensagens = await MensagemSuporte.find({ chamadoId: chamado._id }).sort({ createdAt: 1 }).lean();
  const contexto = mensagens.map((mensagem) => `${mensagem.remetenteTipo}: ${mensagem.texto}`).join("\n");
  const orConditions = [];
  if (chamado.categoria) orConditions.push({ categoria: chamado.categoria });
  if (chamado.aiCategoria) orConditions.push({ aiCategoria: chamado.aiCategoria });

  const relacionados = orConditions.length
    ? await ChamadoSuporte.find({
        _id: { $ne: chamado._id },
        status: { $ne: "Concluído" },
        $or: orConditions,
      })
        .populate("pacienteId", "nome")
        .limit(5)
        .lean()
    : [];

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const fallback = {
      resumo: chamado.resumo || mensagens.map((m) => m.texto).join(" ").slice(0, 500),
      problemaPrincipal: chamado.assunto || chamado.categoria || "Atendimento de suporte",
      informacoesFaltantes: ["Confirmar detalhes adicionais com o paciente."],
      respostasSugeridas: ["Olá! Recebemos sua solicitação e estamos analisando. Poderia fornecer mais detalhes?"],
      procedimentos: ["Verificar o histórico do chamado.", "Solicitar informações complementares."],
      categoria: chamado.categoria || "Outros",
      prioridade: "Média",
    };

    await ChamadoSuporte.updateOne(
      { _id: chamado._id },
      {
        $set: {
          aiResumo: fallback.resumo,
          aiCategoria: fallback.categoria,
          aiPrioridade: fallback.prioridade,
          aiInformacoesFaltantes: fallback.informacoesFaltantes,
          aiAtualizadoEm: new Date(),
        },
      }
    );

    return res.status(200).json({ ...fallback, chamadosRelacionados: relacionados.map((item) => ({ _id: item._id, assunto: item.assunto, status: item.status, paciente: item.pacienteId?.nome })) });
  }

  const ai = new GoogleGenAI({ apiKey });
  const prompt = `Você é um assistente de atendimento do aplicativo Saúde Recife.
Responda SOMENTE em JSON válido, sem markdown e sem texto extra.

Objetivo: auxiliar um administrador a atender um chamado de suporte.

Instruções rígidas:
- Retorne um objeto JSON com exatamente estes campos:
  {
    "resumo": "...",
    "problemaPrincipal": "...",
    "informacoesFaltantes": ["..."],
    "respostasSugeridas": ["..."],
    "procedimentos": ["..."],
    "categoria": "Agendamento|Conta e Acesso|Consultas|Aplicativo|Perfil|Outros",
    "prioridade": "Baixa|Média|Alta"
  }
- resumo deve resumir a conversa de forma objetiva.
- problemaPrincipal deve identificar o problema central.
- informacoesFaltantes deve listar informações que ainda precisam ser solicitadas.
- respostasSugeridas deve conter 2 ou 3 respostas educadas, claras e profissionais, prontas para o administrador editar e enviar.
- procedimentos deve listar passos sugeridos para solucionar o problema.
- categoria e prioridade devem ser sugeridas.
- Não afirme que o problema foi resolvido sem confirmação.
- Não invente informações sobre o paciente.
- Não execute ações administrativas.
- Histórico do chamado:
Assunto: ${chamado.assunto}
Categoria informada: ${chamado.categoria}
Resumo informado: ${chamado.resumo}
Mensagens:
${contexto || "Nenhuma mensagem ainda."}`;

  let response;
  try {
    response = await comTimeout(ai.models.generateContent({ model: "gemini-3.6-flash", contents: prompt }), 7500);
  } catch {
    return res.status(200).json({
      resumo: chamado.resumo || contexto.slice(0, 500),
      problemaPrincipal: chamado.assunto || "Atendimento de suporte",
      informacoesFaltantes: ["Confirmar detalhes adicionais com o paciente."],
      respostasSugeridas: ["Olá! Recebemos sua solicitação e estamos analisando. Poderia fornecer mais detalhes?"],
      procedimentos: ["Verificar o histórico do chamado.", "Solicitar informações complementares."],
      categoria: chamado.categoria || "Outros",
      prioridade: "Média",
      chamadosRelacionados: relacionados.map((item) => ({ _id: item._id, assunto: item.assunto, status: item.status, paciente: item.pacienteId?.nome })),
    });
  }

  let resultado;
  try {
    resultado = JSON.parse(limparJsonTexto(extrairTextoModelo(response)));
  } catch {
    return res.status(200).json({
      resumo: chamado.resumo || contexto.slice(0, 500),
      problemaPrincipal: chamado.assunto || "Atendimento de suporte",
      informacoesFaltantes: ["Confirmar detalhes adicionais com o paciente."],
      respostasSugeridas: ["Olá! Recebemos sua solicitação e estamos analisando. Poderia fornecer mais detalhes?"],
      procedimentos: ["Verificar o histórico do chamado.", "Solicitar informações complementares."],
      categoria: chamado.categoria || "Outros",
      prioridade: "Média",
      chamadosRelacionados: relacionados.map((item) => ({ _id: item._id, assunto: item.assunto, status: item.status, paciente: item.pacienteId?.nome })),
    });
  }

  const payload = {
    resumo: String(resultado.resumo || chamado.resumo || contexto.slice(0, 500)).trim().slice(0, 4000),
    problemaPrincipal: String(resultado.problemaPrincipal || chamado.assunto || "Atendimento de suporte").trim().slice(0, 300),
    informacoesFaltantes: Array.isArray(resultado.informacoesFaltantes)
      ? resultado.informacoesFaltantes.map((item) => String(item).trim()).filter(Boolean).slice(0, 8)
      : [],
    respostasSugeridas: Array.isArray(resultado.respostasSugeridas)
      ? resultado.respostasSugeridas.map((item) => String(item).trim()).filter(Boolean).slice(0, 5)
      : [],
    procedimentos: Array.isArray(resultado.procedimentos)
      ? resultado.procedimentos.map((item) => String(item).trim()).filter(Boolean).slice(0, 8)
      : [],
    categoria: normalizarCategoria(String(resultado.categoria || chamado.categoria || "Outros").trim()),
    prioridade: normalizarPrioridade(String(resultado.prioridade || "Média").trim()),
  };

  await ChamadoSuporte.updateOne(
    { _id: chamado._id },
    {
      $set: {
        aiResumo: payload.resumo,
        aiCategoria: payload.categoria,
        aiPrioridade: payload.prioridade,
        aiInformacoesFaltantes: payload.informacoesFaltantes,
        aiAtualizadoEm: new Date(),
      },
    }
  );

  return res.status(200).json({
    ...payload,
    chamadosRelacionados: relacionados.map((item) => ({ _id: item._id, assunto: item.assunto, status: item.status, paciente: item.pacienteId?.nome })),
  });
});