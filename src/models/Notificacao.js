import mongoose from "mongoose";

const notificacaoSchema = new mongoose.Schema({
  destinatarioId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  tipoDestinatario: { type: String, enum: ["PACIENTE", "MEDICO"], required: true },
  titulo: { type: String, required: true, trim: true, maxlength: 120 },
  descricao: { type: String, required: true, trim: true, maxlength: 300 },
  link: { type: String, required: true, trim: true },
  lidaEm: { type: Date, default: null },
}, { timestamps: true, versionKey: false });

notificacaoSchema.index({ destinatarioId: 1, tipoDestinatario: 1, lidaEm: 1, createdAt: -1 });

export default mongoose.model("Notificacao", notificacaoSchema);
