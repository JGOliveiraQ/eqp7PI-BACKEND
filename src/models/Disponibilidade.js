import mongoose from "mongoose";
import "./Profissional.js";
import "./Clinica.js";

const disponibilidadeSchema = new mongoose.Schema(
  {
    profissionalId: { type: mongoose.Schema.Types.ObjectId, ref: "Profissional", required: true },
    clinicaId: { type: mongoose.Schema.Types.ObjectId, ref: "Clinica", required: true },
    dataHora: { type: Date, required: true },
    tipo: { type: String, enum: ["Presencial", "Telemedicina"], default: "Presencial" },
    status: { type: String, enum: ["DISPONIVEL", "RESERVADO", "BLOQUEADO"], default: "DISPONIVEL" }
  },
  { timestamps: true, versionKey: false }
);

disponibilidadeSchema.index({ profissionalId: 1, dataHora: 1 }, { unique: true });

export default mongoose.model("Disponibilidade", disponibilidadeSchema);
