import mongoose from "mongoose";

const chamadoSuporteSchema = new mongoose.Schema(
  {
    pacienteId: { type: mongoose.Schema.Types.ObjectId, ref: "Paciente", required: true, index: true },
    assunto: { type: String, trim: true, default: "Atendimento de suporte" },
    categoria: { type: String, trim: true, default: "Outros" },
    resumo: { type: String, trim: true, default: "" },
    aiTitulo: { type: String, trim: true, default: "" },
    aiCategoria: { type: String, trim: true, default: "" },
    aiResumo: { type: String, trim: true, default: "" },
    aiPrioridade: { type: String, trim: true, default: "" },
    aiInformacoesFaltantes: { type: [String], default: [] },
    aiAtualizadoEm: { type: Date },
    status: {
      type: String,
      enum: ["Aguardando atendimento", "Em atendimento", "Concluído"],
      default: "Aguardando atendimento",
      index: true,
    },
    naoLidasAdmin: { type: Number, default: 0 },
    naoLidasPaciente: { type: Number, default: 0 },
    concluidoEm: { type: Date },
    concluidoPor: { type: mongoose.Schema.Types.ObjectId, ref: "Administrador" },
  },
  { timestamps: true, versionKey: false }
);

chamadoSuporteSchema.index({ pacienteId: 1, status: 1, createdAt: -1 });

export default mongoose.model("ChamadoSuporte", chamadoSuporteSchema);
