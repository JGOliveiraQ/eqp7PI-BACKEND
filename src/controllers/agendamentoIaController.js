import { GoogleGenAI } from "@google/genai";
import Profissional from "../models/Profissional.js";
import Disponibilidade from "../models/Disponibilidade.js";
import Agendamento from "../models/Agendamento.js";
import { criarNotificacao } from "../utils/notificacaoHelper.js";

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

const normalizarData = (valor) => {
  if (!valor) return null;
  const texto = String(valor).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return null;
  const data = new Date(`${texto}T12:00:00`);
  return Number.isNaN(data.getTime()) ? null : texto;
};

const normalizarHora = (valor) => {
  if (!valor) return null;
  const texto = String(valor).trim();
  if (!/^\d{1,2}:\d{2}$/.test(texto)) return null;
  const [hora, minuto] = texto.split(":").map(Number);
  if (hora < 0 || hora > 23 || minuto < 0 || minuto > 59) return null;
  return `${String(hora).padStart(2, "0")}:${String(minuto).padStart(2, "0")}`;
};

const buscarProfissional = async (nome) => {
  if (!nome) return null;
  const termo = String(nome).toLowerCase();
  const medicos = await Profissional.find({}).lean();
  const encontrado = medicos.find((medico) => medico.nome.toLowerCase().includes(termo));
  return encontrado || null;
};

export const agendamentoIa = asyncHandler(async (req, res) => {
  const pacienteId = req.usuario?.pacienteId;
  if (!pacienteId) return res.status(401).json({ message: "Paciente não identificado." });

  const mensagem = String(req.body?.mensagem || "").trim();
  if (!mensagem) return res.status(400).json({ message: "A mensagem é obrigatória." });

  const estado = req.body?.estado && typeof req.body.estado === "object" ? req.body.estado : {};
  const hoje = new Date().toISOString().slice(0, 10);

  const apiKey = process.env.GEMINI_API_KEY;
  let extraido = {
    intencao: /agend|consulta|marcar|reservar/i.test(mensagem),
    profissional: null,
    data: null,
    hora: null,
    tipo: null,
    confirmacao: null,
  };


  if (apiKey) {
    const ai = new GoogleGenAI({ apiKey });
    const prompt = `Você é um assistente de agendamento do aplicativo Saúde Recife. Converse de forma natural, educada e objetiva, como um atendente humano.

Responda SOMENTE em JSON válido, sem markdown e sem texto extra.

Objetivo: interpretar a mensagem do paciente, extrair dados para agendamento e gerar a próxima resposta do assistente.

Instruções rígidas:
- Retorne um objeto JSON com exatamente estes campos:
  {
    "intencao": true|false,
    "profissional": "nome do profissional ou null",
    "data": "YYYY-MM-DD ou null",
    "hora": "HH:MM ou null",
    "tipo": "Presencial|Telemedicina|null",
    "confirmacao": true|false|null,
    "resposta": "mensagem natural para o paciente"
  }
- intencao deve ser true se o paciente quiser agendar, remarcar ou consultar disponibilidade.
- profissional deve conter o nome mencionado, ou null.
- data deve ser uma data futura em formato YYYY-MM-DD, considerando que hoje é ${hoje}. Se o paciente disser "amanhã", "sexta", etc., calcule a data.
- hora deve estar em formato HH:MM (24 horas).
- tipo deve ser Presencial ou Telemedicina se mencionado, senão null.
- confirmacao deve ser true se o paciente confirmou (sim, confirmo, pode agendar, ok), false se negou, ou null se não houver confirmação.
- resposta deve ser uma mensagem curta e natural em português do Brasil, conduzindo a conversa. Se faltar algum dado, pergunte de forma amigável. Se todos os dados estiverem presentes, peça confirmação. Se o paciente confirmou, confirme o sucesso. Não repita perguntas já respondidas.
- Não invente dados que não estejam na mensagem.
- Mensagem do paciente: "${mensagem.replace(/"/g, "'")}"`;

    try {
      const response = await comTimeout(ai.models.generateContent({ model: "gemini-3.6-flash", contents: prompt }), 7500);
      const parsed = JSON.parse(limparJsonTexto(extrairTextoModelo(response)));
      extraido = {
        intencao: Boolean(parsed.intencao),
        profissional: parsed.profissional ? String(parsed.profissional).trim() : null,
        data: normalizarData(parsed.data),
        hora: normalizarHora(parsed.hora),
        tipo: ["Presencial", "Telemedicina"].includes(parsed.tipo) ? parsed.tipo : null,
        confirmacao: parsed.confirmacao === true ? true : parsed.confirmacao === false ? false : null,
        resposta: parsed.resposta ? String(parsed.resposta).trim() : null,
      };
    } catch {
      // mantém extração básica
    }
  }

  // Fallback de confirmação
  if (extraido.confirmacao === null) {
    if (/sim|confirmo|pode agendar|pode marcar|ok\b/i.test(mensagem)) extraido.confirmacao = true;
    else if (/n[aã]o|cancelar|cancela/i.test(mensagem)) extraido.confirmacao = false;
  }

  // Fallback: tentar identificar profissional pelo nome na mensagem
  if (!extraido.profissional) {
    const medicos = await Profissional.find({}).lean();
    const termo = mensagem.toLowerCase();
    const tituloRegex = /^(dr|dra|dr\.|dra\.)$/i;

    // Primeiro: nome completo contido na mensagem
    let encontrado = medicos.find((medico) => termo.includes(medico.nome.toLowerCase()));

    // Segundo: todos os tokens significativos do nome presentes
    if (!encontrado) {
      encontrado = medicos.find((medico) => {
        const partes = medico.nome.toLowerCase().split(/\s+/).filter((p) => !tituloRegex.test(p));
        return partes.length > 0 && partes.every((parte) => termo.includes(parte));
      });
    }

    // Terceiro: pelo menos um token significativo em comum
    if (!encontrado) {
      let melhorPontuacao = 0;
      const candidatos = [];
      for (const medico of medicos) {
        const partes = medico.nome.toLowerCase().split(/\s+/).filter((p) => !tituloRegex.test(p));
        const pontuacao = partes.filter((parte) => termo.includes(parte)).length;
        if (pontuacao > melhorPontuacao) {
          melhorPontuacao = pontuacao;
          candidatos.length = 0;
          candidatos.push(medico);
        } else if (pontuacao === melhorPontuacao && pontuacao > 0) {
          candidatos.push(medico);
        }
      }
      if (candidatos.length === 1) encontrado = candidatos[0];
      else if (candidatos.length > 1) {
        extraido.ambiguidade = candidatos.map((m) => m.nome);
      }
    }

    if (encontrado) extraido.profissional = encontrado.nome;
  }

  // Fallback de extração para data e hora
  if (!extraido.data) {
    const dateMatch = mensagem.match(/(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?/);
    if (dateMatch) {
      const day = String(dateMatch[1]).padStart(2, "0");
      const month = String(dateMatch[2]).padStart(2, "0");
      let year = dateMatch[3] || String(new Date().getFullYear());
      if (year.length === 2) year = `20${year}`;
      extraido.data = `${year}-${month}-${day}`;
    } else if (/amanh[aã]/i.test(mensagem)) {
      const d = new Date();
      d.setDate(d.getDate() + 1);
      extraido.data = d.toISOString().slice(0, 10);
    } else if (/hoje/i.test(mensagem)) {
      extraido.data = new Date().toISOString().slice(0, 10);
    }
  }

  if (!extraido.hora) {
    const timeMatch = mensagem.match(/(\d{1,2}):(\d{2})/);
    if (timeMatch) {
      extraido.hora = `${String(timeMatch[1]).padStart(2, "0")}:${timeMatch[2]}`;
    }
  }

  const novoEstado = { ...estado };
  if (extraido.profissional) novoEstado.profissional = extraido.profissional;
  if (extraido.data) novoEstado.data = extraido.data;
  if (extraido.hora) novoEstado.hora = extraido.hora;
  if (extraido.tipo) novoEstado.tipo = extraido.tipo;
  if (extraido.confirmacao !== null) novoEstado.confirmacao = extraido.confirmacao;

  // Se não for intenção de agendamento e não houver estado, usa triagem
  if (!extraido.intencao && !estado?.profissional && !estado?.data && !estado?.hora) {
    return res.status(200).json({
      acao: "triagem",
      resposta: extraido.resposta || "Posso ajudar com triagem de sintomas ou agendamento de consultas. Se quiser agendar, me diga o profissional, a data e o horário desejados.",
      estado: novoEstado,
    });
  }

  // Resolver profissional
  if (novoEstado.profissional && !novoEstado.profissionalId) {
    const medico = await buscarProfissional(novoEstado.profissional);
    if (medico) {
      novoEstado.profissionalId = String(medico._id);
      novoEstado.profissionalNome = medico.nome;
      novoEstado.clinicaId = String(medico.clinicaId);
      if (!novoEstado.tipo) novoEstado.tipo = medico.atendeTelemedicina ? "Telemedicina" : "Presencial";
    } else {
      return res.status(200).json({
        acao: "perguntar",
        resposta: extraido.resposta || `Não encontrei um profissional com o nome "${novoEstado.profissional}". Poderia informar o nome completo ou escolher outro profissional?`,
        estado: novoEstado,
      });
    }
  }

  // Verificar etapa de confirmação
  if (novoEstado.etapa === "confirmando") {
    if (extraido.confirmacao === true) {
      // Criar agendamento
      const dataHora = new Date(`${novoEstado.data}T${novoEstado.hora}:00`);
      const disponibilidade = await Disponibilidade.findOneAndUpdate(
        { profissionalId: novoEstado.profissionalId, clinicaId: novoEstado.clinicaId, dataHora, status: "DISPONIVEL", tipo: novoEstado.tipo },
        { $set: { status: "RESERVADO" } },
        { new: true }
      );

      if (!disponibilidade) {
        novoEstado.etapa = "coletando";
        return res.status(200).json({
          acao: "sem_horario",
          resposta: `O horário ${novoEstado.hora} em ${novoEstado.data} não está disponível para ${novoEstado.profissionalNome}. Deseja tentar outro horário?`,
          estado: novoEstado,
        });
      }

      let agendamento;
      try {
        agendamento = await Agendamento.create({
          pacienteId,
          profissionalId: novoEstado.profissionalId,
          clinicaId: novoEstado.clinicaId,
          dataHora,
          tipo: novoEstado.tipo,
          status: "Confirmado",
        });
      } catch (error) {
        await Disponibilidade.findByIdAndUpdate(disponibilidade._id, { status: "DISPONIVEL" });
        throw error;
      }

      await criarNotificacao({
        destinatarioId: pacienteId,
        tipoDestinatario: "PACIENTE",
        titulo: "Agendamento confirmado",
        descricao: `Sua consulta com ${novoEstado.profissionalNome} foi agendada para ${dataHora.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}.`,
        tipo: "AGENDAMENTO",
        dados: { agendamentoId: agendamento._id },
        link: "/meus-agendamentos",
      });

      novoEstado.etapa = "concluido";
      novoEstado.agendamentoId = String(agendamento._id);
      return res.status(201).json({
        acao: "agendado",
        resposta: extraido.resposta || `Pronto! Sua consulta com ${novoEstado.profissionalNome} foi agendada para ${dataHora.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}. Você pode ver os detalhes em "Meus agendamentos".`,
        estado: novoEstado,
        agendamento,
      });
    }

    if (extraido.confirmacao === false) {
      novoEstado.etapa = "coletando";
      novoEstado.confirmacao = null;
      return res.status(200).json({
        acao: "cancelado",
        resposta: extraido.resposta || "Tudo bem, cancelei o agendamento. Posso ajudar com mais alguma coisa?",
        estado: novoEstado,
      });
    }
  }

  // Se houver ambiguidade de profissional, perguntar
  if (!novoEstado.profissionalId && extraido.ambiguidade?.length) {
    return res.status(200).json({
      acao: "perguntar",
      resposta: `Encontrei mais de um profissional com esse nome: ${extraido.ambiguidade.join(", ")}. Qual deles você prefere?`,
      estado: novoEstado,
    });
  }

  // Se o paciente perguntar com quem pode agendar, sugerir profissionais
  if (!novoEstado.profissionalId && /com quem|qual profissional|quem (pode|atende|faz|agenda)/i.test(mensagem)) {
    const medicos = await Profissional.find({}).limit(6).lean();
    const lista = medicos.map((medico) => `${medico.nome} (${medico.especialidade})`).join(", ");
    return res.status(200).json({
      acao: "perguntar",
      resposta: `Você pode agendar com qualquer profissional disponível. Alguns deles: ${lista}. Me diga o nome do profissional que preferir.`,
      estado: novoEstado,
    });
  }

  // Coletar dados faltantes
  if (!novoEstado.profissionalId) {
    novoEstado.etapa = "coletando";
    return res.status(200).json({
      acao: "perguntar",
      resposta: extraido.resposta || "Para agendar, me diga com qual profissional você gostaria de consultar.",
      estado: novoEstado,
    });
  }

  if (!novoEstado.data) {
    novoEstado.etapa = "coletando";
    return res.status(200).json({
      acao: "perguntar",
      resposta: extraido.resposta || `Com ${novoEstado.profissionalNome}, para qual dia você prefere? Pode me dizer a data (dia/mês/ano).`,
      estado: novoEstado,
    });
  }

  if (!novoEstado.hora) {
    novoEstado.etapa = "coletando";
    return res.status(200).json({
      acao: "perguntar",
      resposta: extraido.resposta || `Qual horário seria melhor para você? (por exemplo, 19:00)`,
      estado: novoEstado,
    });
  }

  // Todos os dados coletados: verificar disponibilidade
  const dataHora = new Date(`${novoEstado.data}T${novoEstado.hora}:00`);
  if (Number.isNaN(dataHora.getTime()) || dataHora <= new Date()) {
    novoEstado.etapa = "coletando";
    novoEstado.data = null;
    novoEstado.hora = null;
    return res.status(200).json({
      acao: "perguntar",
      resposta: extraido.resposta || "A data e o horário precisam ser no futuro. Me passe uma data e horário válidos.",
      estado: novoEstado,
    });
  }

  const disponibilidade = await Disponibilidade.findOne({
    profissionalId: novoEstado.profissionalId,
    clinicaId: novoEstado.clinicaId,
    dataHora,
    status: "DISPONIVEL",
  });

  if (!disponibilidade) {
    // sugerir horários disponíveis no mesmo dia
    const slots = await Disponibilidade.find({
      profissionalId: novoEstado.profissionalId,
      clinicaId: novoEstado.clinicaId,
      dataHora: { $gte: new Date(`${novoEstado.data}T00:00:00`), $lt: new Date(`${novoEstado.data}T23:59:59`) },
      status: "DISPONIVEL",
    }).sort({ dataHora: 1 }).limit(5);

    const sugestoes = slots.map((slot) => new Date(slot.dataHora).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })).join(", ");
    const horaSolicitada = novoEstado.hora;
    novoEstado.etapa = "coletando";
    novoEstado.hora = null;
    return res.status(200).json({
      acao: "sem_horario",
      resposta: sugestoes
        ? `O horário ${horaSolicitada} não está disponível para ${novoEstado.profissionalNome} em ${novoEstado.data.split("-").reverse().join("/")}. Horários disponíveis nesse dia: ${sugestoes}.`
        : `Não há horários disponíveis para ${novoEstado.profissionalNome} em ${novoEstado.data.split("-").reverse().join("/")}. Tente outra data.`,
      estado: novoEstado,
    });
  }

  novoEstado.tipo = disponibilidade.tipo;
  novoEstado.etapa = "confirmando";
  return res.status(200).json({
    acao: "confirmar",
      resposta: extraido.resposta || `Posso confirmar então: consulta com ${novoEstado.profissionalNome} em ${novoEstado.data.split("-").reverse().join("/")} às ${novoEstado.hora} (${novoEstado.tipo})? Me diga "sim" para confirmar ou "não" para cancelar.`,
    estado: novoEstado,
  });
});