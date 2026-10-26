import mongoose from "mongoose";

const prontuarioSchema = new mongoose.Schema({
  agendamentoId: { type: mongoose.Schema.Types.ObjectId, ref: "Agendamento", required: true, unique: true },
  profissionalId: { type: mongoose.Schema.Types.ObjectId, ref: "Profissional", required: true },
  pacienteId: { type: mongoose.Schema.Types.ObjectId, ref: "Paciente", required: true },
  queixaPrincipal: { type: String, trim: true, default: "" },
  anamnese: { type: String, trim: true, default: "" },
  hipoteseDiagnostica: { type: String, trim: true, default: "" },
  conduta: { type: String, trim: true, default: "" },
  retornoEmDias: { type: Number, min: 1, default: null },
}, { timestamps: true, versionKey: false });

export default mongoose.model("Prontuario", prontuarioSchema);
