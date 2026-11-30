import mongoose from "mongoose";
import "./Paciente.js";
import "./Profissional.js";
import "./Clinica.js";

const agendamentoSchema = new mongoose.Schema(
  {
    pacienteId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Paciente",
      required: true
    },
    profissionalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Profissional",
      required: true
    },
    clinicaId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Clinica",
      required: true
    },
    dataHora: {
      type: Date,
      required: true
    },
    tipo: {
      type: String,
      enum: ["Presencial", "Telemedicina"],
      default: "Presencial"
    },
    status: {
      type: String,
      enum: ["Confirmado", "Em andamento", "Concluido", "Cancelado"],
      default: "Confirmado"
    },
    instrucoes: {
      type: String,
      default: "",
      trim: true
    },
    lembreteEnviado: {
      type: Boolean,
      default: false
    },
    criadoEm: {
      type: Date,
      default: Date.now
    }
  },
  {
    versionKey: false
  }
);

// Só impede dois agendamentos ativos no mesmo horário.
// Cancelado fica de fora para o horário poder ser reservado de novo.
agendamentoSchema.index(
  { profissionalId: 1, dataHora: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ["Confirmado", "Em andamento", "Concluido"] }
    }
  }
);

const Agendamento = mongoose.model("Agendamento", agendamentoSchema);

export default Agendamento;

