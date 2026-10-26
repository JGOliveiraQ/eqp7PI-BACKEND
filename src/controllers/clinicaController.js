import Clinica from "../models/Clinica.js";

const campos = ["nome", "endereco", "bairro", "cidade", "telefone"];

export const listarClinicas = async (req, res) => {
  const busca = String(req.query.busca || "").trim();
  const filtro = busca
    ? { $or: campos.slice(0, 4).map((campo) => ({ [campo]: { $regex: busca, $options: "i" } })) }
    : {};
  const clinicas = await Clinica.find(filtro).sort({ nome: 1 }).lean();
  return res.status(200).json({ total: clinicas.length, dados: clinicas });
};

export const criarClinica = async (req, res) => {
  const dados = Object.fromEntries(campos.filter((campo) => req.body[campo] !== undefined).map((campo) => [campo, String(req.body[campo]).trim()]));
  if (!dados.nome || !dados.endereco || !dados.bairro) {
    return res.status(400).json({ message: "nome, endereco e bairro são obrigatórios." });
  }
  const clinica = await Clinica.create(dados);
  return res.status(201).json(clinica);
};

export const atualizarClinica = async (req, res) => {
  const dados = Object.fromEntries(campos.filter((campo) => req.body[campo] !== undefined).map((campo) => [campo, String(req.body[campo]).trim()]));
  const clinica = await Clinica.findByIdAndUpdate(req.params.id, dados, { new: true, runValidators: true });
  if (!clinica) return res.status(404).json({ message: "Clínica não encontrada." });
  return res.status(200).json(clinica);
};
