import mongoose from "mongoose";

const notificacaoSchema = new mongoose.Schema({
  destinatarioId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  tipoDestinatario: { type: String, enum: ["PACIENTE", "MEDICO", "ADMIN"], required: true },
  titulo: { type: String, required: true, trim: true, maxlength: 120 },
  descricao: { type: String, required: true, trim: true, maxlength: 500 },
  tipo: { type: String, default: "GERAL", trim: true },
  dados: { type: mongoose.Schema.Types.Mixed, default: {} },
  link: { type: String, trim: true, default: "/notificacoes" },
  lidaEm: { type: Date, default: null },
  criadoPor: { type: mongoose.Schema.Types.ObjectId, ref: "Administrador" },
}, { timestamps: true, versionKey: false });

notificacaoSchema.index({ destinatarioId: 1, tipoDestinatario: 1, lidaEm: 1, createdAt: -1 });

export default mongoose.model("Notificacao", notificacaoSchema);
