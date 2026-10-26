import mongoose from "mongoose";

const avaliacaoSchema = new mongoose.Schema({
  agendamentoId: { type: mongoose.Schema.Types.ObjectId, ref: "Agendamento", required: true, unique: true },
  pacienteId: { type: mongoose.Schema.Types.ObjectId, ref: "Paciente", required: true },
  profissionalId: { type: mongoose.Schema.Types.ObjectId, ref: "Profissional", required: true },
  nota: { type: Number, required: true, min: 1, max: 5 },
  comentario: { type: String, trim: true, maxlength: 500, default: "" },
}, { timestamps: true, versionKey: false });

avaliacaoSchema.index({ profissionalId: 1, createdAt: -1 });

export default mongoose.model("Avaliacao", avaliacaoSchema);
