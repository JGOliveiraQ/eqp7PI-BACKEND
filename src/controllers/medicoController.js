import Profissional from "../models/Profissional.js";
import Agendamento from "../models/Agendamento.js";
import Disponibilidade from "../models/Disponibilidade.js";
import Clinica from "../models/Clinica.js";
import bcrypt from "bcryptjs";
import Avaliacao from "../models/Avaliacao.js";

const adicionarResumoAvaliacoes = async (medicos) => {
  const ids = medicos.map((medico) => medico._id);
  const resumos = await Avaliacao.aggregate([
    { $match: { profissionalId: { $in: ids } } },
    { $group: { _id: "$profissionalId", media: { $avg: "$nota" }, total: { $sum: 1 } } }
  ]);
  const porProfissional = new Map(resumos.map((resumo) => [String(resumo._id), { media: Number(resumo.media.toFixed(1)), total: resumo.total }]));
  return medicos.map((medico) => ({ ...medico.toObject(), avaliacao: porProfissional.get(String(medico._id)) || { media: 0, total: 0 } }));
};

export const listarMedicos = async (req, res) => {
    const { especialidade, busca, clinicaId, atendeTelemedicina } = req.query;
    const filtro = {};

    if (especialidade) {
      filtro.especialidade = { $regex: especialidade, $options: "i" };
    }

    if (busca) {
      filtro.$or = [
        { nome: { $regex: busca, $options: "i" } },
        { especialidade: { $regex: busca, $options: "i" } }
      ];
    }

    if (atendeTelemedicina !== undefined) {
      filtro.atendeTelemedicina = atendeTelemedicina === "true";
    }

    if (clinicaId) filtro.clinicaId = clinicaId;

    const medicos = await Profissional.find(filtro)
      .select("-senha")
      .populate({
        path: "clinicaId",
        select: "nome endereco bairro cidade telefone"
      })
      .sort({ nome: 1 });

    const disponibilidades = await Disponibilidade.find({
      profissionalId: { $in: medicos.map((medico) => medico._id) },
      status: "DISPONIVEL",
      dataHora: { $gte: new Date() }
    }).sort({ dataHora: 1 }).lean();
    const porProfissional = new Map();
    disponibilidades.forEach((slot) => {
      const chave = String(slot.profissionalId);
      porProfissional.set(chave, [...(porProfissional.get(chave) || []), slot.dataHora.toISOString()]);
    });

    const medicosComAvaliacoes = await adicionarResumoAvaliacoes(medicos);
    return res.status(200).json({
      total: medicos.length,
      dados: medicosComAvaliacoes.map((medico) => ({ ...medico, agendaDisponivel: porProfissional.get(String(medico._id)) || [] }))
    });
};

export const criarProfissional = async (req, res) => {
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
  return res.status(201).json({ message: "Profissional cadastrado com sucesso.", profissional });
};

export const atualizarProfissional = async (req, res) => {
  const campos = ["nome", "crm", "especialidade", "clinicaId", "bio", "fotoUrl", "atendeTelemedicina"];
  const dados = Object.fromEntries(campos.filter((campo) => req.body[campo] !== undefined).map((campo) => [campo, req.body[campo]]));
  if (dados.clinicaId && !(await Clinica.exists({ _id: dados.clinicaId }))) {
    return res.status(400).json({ message: "Clínica informada não existe." });
  }
  if (req.body.senha) dados.senha = await bcrypt.hash(String(req.body.senha), 10);
  const profissional = await Profissional.findByIdAndUpdate(req.params.id, dados, { new: true, runValidators: true }).select("-senha");
  if (!profissional) return res.status(404).json({ message: "Profissional não encontrado." });
  return res.status(200).json({ message: "Profissional atualizado com sucesso.", profissional });
};

export const obterDetalhesMedico = async (req, res) => {
    const { id } = req.params;

    const profissional = await Profissional.findById(id).select("-senha").populate({
      path: "clinicaId",
      select: "nome endereco bairro cidade telefone"
    });

    if (!profissional) {
      return res.status(404).json({ message: "Médico não encontrado." });
    }

    const [agenda, agendaDisponivel] = await Promise.all([
      Agendamento.find({ profissionalId: id, dataHora: { $gte: new Date() }, status: { $ne: "Cancelado" } })
        .select("dataHora status pacienteId").sort({ dataHora: 1 }).limit(10),
      Disponibilidade.find({ profissionalId: id, status: "DISPONIVEL", dataHora: { $gte: new Date() } })
        .select("dataHora tipo").sort({ dataHora: 1 }).lean()
    ]);

    const [profissionalComAvaliacao] = await adicionarResumoAvaliacoes([profissional]);
    return res.status(200).json({
      profissional: profissionalComAvaliacao,
      agenda,
      agendaDisponivel
    });
};
