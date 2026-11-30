import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import Paciente from "../models/Paciente.js";
import Profissional from "../models/Profissional.js";
import Administrador from "../models/Administrador.js";

const CONDICOES_CONHECIDAS_VALIDAS = new Set([
  "hipertensao",
  "diabetes",
  "colesterol_alto",
  "asma_bronquite",
  "doenca_cardiaca",
  "outra_condicao"
]);

const STATUS_SAUDE_VALIDOS = new Set(["sim", "nao", "nao_sei"]);
const SINTOMAS_RECENTES_VALIDOS = new Set(["cansaco", "febre", "dor_cabeca", "falta_ar", "sintomas_digestivos", "nenhum_sintoma"]);
const OBJETIVOS_ATENDIMENTO_VALIDOS = new Set(["agendar_consultas", "acompanhar_saude", "segunda_opiniao", "obter_informacoes"]);

const gerarToken = (paciente) => {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error("JWT_SECRET não configurado no ambiente.");
  }

  return jwt.sign(
    {
      pacienteId: paciente._id,
      email: paciente.email,
      tipo: paciente.tipo
    },
    secret,
    { expiresIn: "7d" }
  );
};

const gerarTokenProfissional = (profissional) => {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error("JWT_SECRET não configurado no ambiente.");
  }

  return jwt.sign(
    {
      profissionalId: profissional._id,
      email: profissional.email,
      tipo: "MEDICO"
    },
    secret,
    { expiresIn: "7d" }
  );
};

const gerarTokenAdministrador = (administrador) => {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET não configurado no ambiente.");
  return jwt.sign({ administradorId: administrador._id, email: administrador.email, tipo: "ADMIN" }, secret, { expiresIn: "7d" });
};

const normalizarCpf = (valor = "") => valor.replace(/\D/g, "");

const parseDataNascimento = (valor) => {
  if (!valor) return null;
  const correspondencia = String(valor).match(/^(?:(\d{2})\/(\d{2})\/(\d{4})|(\d{4})-(\d{2})-(\d{2}))$/);
  if (!correspondencia) return null;
  const [, diaBr, mesBr, anoBr, anoIso, mesIso, diaIso] = correspondencia;
  const dia = Number(diaBr || diaIso);
  const mes = Number(mesBr || mesIso);
  const ano = Number(anoBr || anoIso);
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  const hoje = new Date();
  if (data.getUTCFullYear() !== ano || data.getUTCMonth() !== mes - 1 || data.getUTCDate() !== dia || data > hoje) return null;
  return data;
};

const cpfEhValido = (cpf) => {
  const cpfLimpo = normalizarCpf(cpf);

  if (!cpfLimpo || cpfLimpo.length !== 11 || /^([0-9])\1+$/.test(cpfLimpo)) {
    return false;
  }

  let soma = 0;
  for (let i = 0; i < 9; i += 1) {
    soma += Number(cpfLimpo.charAt(i)) * (10 - i);
  }

  let primeiroDigito = 11 - (soma % 11);
  if (primeiroDigito >= 10) {
    primeiroDigito = 0;
  }

  if (Number(cpfLimpo.charAt(9)) !== primeiroDigito) {
    return false;
  }

  soma = 0;
  for (let i = 0; i < 10; i += 1) {
    soma += Number(cpfLimpo.charAt(i)) * (11 - i);
  }

  let segundoDigito = 11 - (soma % 11);
  if (segundoDigito >= 10) {
    segundoDigito = 0;
  }

  return Number(cpfLimpo.charAt(10)) === segundoDigito;
};

export const cadastrarPaciente = async (req, res) => {
  const {
      nome,
      cpf,
      email,
      senha,
      dataNascimento,
      telefone,
        fotoUrl,
        dadosSaude,
        consentimentoDadosSaude
  } = req.body;

  if (!nome || !cpf || !email || !senha) {
      return res.status(400).json({
        message: "nome, cpf, email e senha são obrigatórios."
      });
  }

  const cpfNormalizado = normalizarCpf(cpf);

  if (!cpfEhValido(cpfNormalizado)) {
      return res.status(400).json({ message: "CPF inválido." });
  }

  const nascimento = parseDataNascimento(dataNascimento);
  if (dataNascimento && !nascimento) {
    return res.status(400).json({ message: "Data de nascimento inválida." });
  }

  if (dadosSaude !== undefined) {
      if (consentimentoDadosSaude !== true) {
        return res.status(400).json({ message: "É necessário consentir com o armazenamento dos dados de saúde." });
      }

      if (typeof dadosSaude !== "object" || dadosSaude === null || Array.isArray(dadosSaude)) {
        return res.status(400).json({ message: "As respostas sobre saúde são inválidas." });
      }

      const condicoesConhecidas = dadosSaude.condicoesConhecidas;
      const situacaoCondicoes = dadosSaude.situacaoCondicoes;
      const usoMedicacaoContinua = dadosSaude.usoMedicacaoContinua;
      const alergiasMedicamentos = dadosSaude.alergiasMedicamentos;
      const outraCondicao = dadosSaude.outraCondicao || "";
      const sintomasRecentes = dadosSaude.sintomasRecentes || [];
      const objetivoAtendimento = dadosSaude.objetivoAtendimento;

      if (
        !Array.isArray(condicoesConhecidas)
        || condicoesConhecidas.some((condicao) => !CONDICOES_CONHECIDAS_VALIDAS.has(condicao))
        || !["informadas", "nenhuma_listada", "nao_sei"].includes(situacaoCondicoes)
        || !STATUS_SAUDE_VALIDOS.has(usoMedicacaoContinua)
        || !STATUS_SAUDE_VALIDOS.has(alergiasMedicamentos)
        || typeof outraCondicao !== "string"
        || outraCondicao.length > 120
        || (situacaoCondicoes === "informadas" && condicoesConhecidas.length === 0)
        || (situacaoCondicoes !== "informadas" && condicoesConhecidas.length > 0)
        || (outraCondicao && !condicoesConhecidas.includes("outra_condicao"))
        || !Array.isArray(sintomasRecentes)
        || sintomasRecentes.some((sintoma) => !SINTOMAS_RECENTES_VALIDOS.has(sintoma))
        || (sintomasRecentes.includes("nenhum_sintoma") && sintomasRecentes.length > 1)
        || !OBJETIVOS_ATENDIMENTO_VALIDOS.has(objetivoAtendimento)
      ) {
        return res.status(400).json({ message: "As respostas sobre saúde são inválidas." });
      }
  }

  const emailNormalizado = String(email).trim().toLowerCase();

  const pacienteExistente = await Paciente.findOne({
      $or: [
        { cpf: cpfNormalizado },
        { email: emailNormalizado }
      ]
  });

  if (pacienteExistente) {
      const motivo = pacienteExistente.email === emailNormalizado ? "E-mail já cadastrado." : "CPF já cadastrado.";
      return res.status(409).json({ message: motivo });
  }

  const senhaHash = await bcrypt.hash(senha, 10);
  const paciente = await Paciente.create({
      nome: String(nome).trim(),
      cpf: cpfNormalizado,
      email: emailNormalizado,
      senha: senhaHash,
      dataNascimento: nascimento || undefined,
      telefone: telefone ? String(telefone).trim() : "",
      ...(dadosSaude && {
        dadosSaude: {
          condicoesConhecidas: dadosSaude.condicoesConhecidas,
          situacaoCondicoes: dadosSaude.situacaoCondicoes,
          outraCondicao: String(dadosSaude.outraCondicao || "").trim(),
          usoMedicacaoContinua: dadosSaude.usoMedicacaoContinua,
          alergiasMedicamentos: dadosSaude.alergiasMedicamentos,
          sintomasRecentes: dadosSaude.sintomasRecentes,
          objetivoAtendimento: dadosSaude.objetivoAtendimento,
          consentimentoArmazenamento: true,
          consentimentoArmazenamentoEm: new Date()
        }
      }),
      fotoUrl: fotoUrl || "",
      tipo: "PACIENTE"
  });

  const token = gerarToken(paciente);

  return res.status(201).json({
      message: "Paciente cadastrado com sucesso.",
      token,
      usuario: paciente.toPublicJSON()
  });
};

export const loginPaciente = async (req, res) => {
  const { email, senha } = req.body;

  if (!email || !senha) {
      return res.status(400).json({
        message: "email e senha são obrigatórios."
      });
  }

  const identificador = String(email).trim();
  const paciente = await Paciente.findOne({
    $or: [
      { email: identificador.toLowerCase() },
      { cpf: normalizarCpf(identificador) }
    ]
  });

  if (!paciente) {
      return res.status(401).json({ message: "Credenciais inválidas." });
  }

  const senhaValida = await bcrypt.compare(String(senha), paciente.senha);
  if (!senhaValida) {
      return res.status(401).json({ message: "Credenciais inválidas." });
  }

  const token = gerarToken(paciente);

  return res.status(200).json({
      message: "Login realizado com sucesso.",
      token,
      usuario: paciente.toPublicJSON()
  });
};

export const loginMedico = async (req, res) => {
  const { email, senha } = req.body;

  if (!email || !senha) {
    return res.status(400).json({ message: "email e senha são obrigatórios." });
  }

  const profissional = await Profissional.findOne({
    email: String(email).trim().toLowerCase()
  });

  if (!profissional) {
    return res.status(401).json({ message: "Credenciais inválidas." });
  }

  const senhaValida = await bcrypt.compare(String(senha), profissional.senha);

  if (!senhaValida) {
    return res.status(401).json({ message: "Credenciais inválidas." });
  }

  const token = gerarTokenProfissional(profissional);

  return res.status(200).json({
    message: "Login de médico realizado com sucesso.",
    token,
    usuario: {
      _id: profissional._id,
      nome: profissional.nome,
      email: profissional.email,
      crm: profissional.crm,
      especialidade: profissional.especialidade,
      preferenciasPrivacidade: profissional.preferenciasPrivacidade,
      preferenciasAcessibilidade: profissional.preferenciasAcessibilidade,
      tipo: "MEDICO"
    }
  });
};

export const loginAdministrador = async (req, res) => {
  const { email, senha } = req.body;
  if (!email || !senha) return res.status(400).json({ message: "email e senha são obrigatórios." });
  const administrador = await Administrador.findOne({ email: String(email).trim().toLowerCase() });
  if (!administrador || !(await bcrypt.compare(String(senha), administrador.senha))) {
    return res.status(401).json({ message: "Credenciais inválidas." });
  }
  return res.status(200).json({
    message: "Login administrativo realizado com sucesso.",
    token: gerarTokenAdministrador(administrador),
    usuario: { _id: administrador._id, nome: administrador.nome, email: administrador.email, tipo: "ADMIN" }
  });
};

export const obterPerfilPaciente = async (req, res) => {
  const paciente = await Paciente.findById(req.usuario.pacienteId).select("-senha");

  if (!paciente) {
      return res.status(404).json({ message: "Paciente não encontrado." });
  }

  return res.status(200).json({ usuario: paciente.toObject() });
};

export const solicitarRecuperacaoSenha = async (req, res) => {
  const { identificador } = req.body || {};

  if (!identificador || !String(identificador).trim()) {
    return res.status(400).json({
      message: "Informe seu e-mail ou CPF."
    });
  }

  const valor = String(identificador).trim();
  const paciente = await Paciente.findOne({
    $or: [
      { email: valor.toLowerCase() },
      { cpf: normalizarCpf(valor) }
    ]
  });

  if (!paciente) {
    return res.status(200).json({
      message: "Se as informações estiverem corretas, enviaremos instruções para recuperação de senha."
    });
  }

  return res.status(200).json({
    message: "Se as informações estiverem corretas, enviaremos instruções para recuperação de senha."
  });
};

export const atualizarPerfilPaciente = async (req, res) => {
  const paciente = await Paciente.findById(req.usuario.pacienteId);

  if (!paciente) {
      return res.status(404).json({ message: "Paciente não encontrado." });
  }

  if (req.body.dataNascimento !== undefined) {
    const nascimento = parseDataNascimento(req.body.dataNascimento);
    if (req.body.dataNascimento && !nascimento) {
      return res.status(400).json({ message: "Data de nascimento inválida." });
    }
    paciente.dataNascimento = nascimento;
  }

  if (req.body.email !== undefined) {
    const email = String(req.body.email).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: "E-mail inválido." });
    }
    const emailEmUso = await Paciente.exists({ email, _id: { $ne: paciente._id } });
    if (emailEmUso) {
      return res.status(409).json({ message: "E-mail já cadastrado." });
    }
    paciente.email = email;
  }

  if (req.body.preferenciasPrivacidade !== undefined) {
    const preferencias = req.body.preferenciasPrivacidade;
    if (!preferencias || typeof preferencias !== "object" || Array.isArray(preferencias)) {
      return res.status(400).json({ message: "Preferências de privacidade inválidas." });
    }
    const campos = ["ocultarDetalhesNotificacoes", "compartilharDadosUso", "notificacoesAgendamento", "lembretesConsulta", "notificacoesSuporte", "notificacoesGerais"];
    if (campos.some((campo) => preferencias[campo] !== undefined && typeof preferencias[campo] !== "boolean")) {
      return res.status(400).json({ message: "Preferências de privacidade inválidas." });
    }
    if (!paciente.preferenciasPrivacidade) paciente.preferenciasPrivacidade = {};
    campos.forEach((campo) => {
      if (preferencias[campo] !== undefined) paciente.preferenciasPrivacidade[campo] = preferencias[campo];
    });
  }

  if (req.body.preferenciasAcessibilidade !== undefined) {
    const preferencias = req.body.preferenciasAcessibilidade;
    if (!preferencias || typeof preferencias !== "object" || Array.isArray(preferencias)) {
      return res.status(400).json({ message: "Preferências de acessibilidade inválidas." });
    }
    if (preferencias.temaEscuro !== undefined && typeof preferencias.temaEscuro !== "boolean") {
      return res.status(400).json({ message: "Preferências de acessibilidade inválidas." });
    }
    const modosValidos = ["padrao", "daltonismo_vermelho_verde", "daltonismo_azul_amarelo", "baixa_visao", "alto_contraste"];
    if (preferencias.modoVisao !== undefined && !modosValidos.includes(preferencias.modoVisao)) {
      return res.status(400).json({ message: "Modo de visão inválido." });
    }
    if (!paciente.preferenciasAcessibilidade) paciente.preferenciasAcessibilidade = {};
    if (preferencias.temaEscuro !== undefined) paciente.preferenciasAcessibilidade.temaEscuro = preferencias.temaEscuro;
    if (preferencias.modoVisao !== undefined) paciente.preferenciasAcessibilidade.modoVisao = preferencias.modoVisao;
  }

  if (req.body.fotoUrl !== undefined) {
    const foto = String(req.body.fotoUrl || "").trim();
    const formatoValido = !foto
      || /^data:image\/(png|jpe?g|webp);base64,/i.test(foto)
      || /^https?:\/\//i.test(foto);
    if (!formatoValido) {
      return res.status(400).json({ message: "Formato de foto inválido." });
    }
    if (foto.length > 900000) {
      return res.status(400).json({ message: "A foto é muito grande. Escolha uma imagem menor." });
    }
    paciente.fotoUrl = foto;
  }

  const camposPermitidos = ["nome", "telefone"];

  camposPermitidos.forEach((campo) => {
      if (req.body[campo] !== undefined) {
        paciente[campo] = req.body[campo];
      }
  });

  if (req.body.senha) {
      paciente.senha = await bcrypt.hash(String(req.body.senha), 10);
  }

  await paciente.save();

  return res.status(200).json({
      message: "Perfil atualizado com sucesso.",
      usuario: paciente.toPublicJSON()
  });
};
