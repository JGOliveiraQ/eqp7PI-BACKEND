import Especialidade from "../models/Especialidade.js";
import Profissional from "../models/Profissional.js";

export const listarEspecialidades = async (_req, res) => {
  const especialidades = await Especialidade.find({ ativo: true }).sort({ nome: 1 }).lean();
  if (especialidades.length) return res.status(200).json({ total: especialidades.length, dados: especialidades });

  const cadastradasNosProfissionais = await Profissional.aggregate([
    { $group: { _id: "$especialidade", totalProfissionais: { $sum: 1 } } },
    { $sort: { _id: 1 } }
  ]);
  const dados = cadastradasNosProfissionais.map((item) => ({
    _id: item._id,
    nome: item._id,
    totalProfissionais: item.totalProfissionais,
    origem: "profissionais"
  }));
  return res.status(200).json({ total: dados.length, dados });
};

export const criarEspecialidade = async (req, res) => {
  const nome = String(req.body.nome || "").trim();
  if (!nome) return res.status(400).json({ message: "nome é obrigatório." });
  const especialidade = await Especialidade.create({ nome, descricao: String(req.body.descricao || "").trim() });
  return res.status(201).json(especialidade);
};
