import mongoose from "mongoose";

const logAuditoriaSchema = new mongoose.Schema(
  {
    usuario: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Administrador",
      required: true
    },
    acao: {
      type: String,
      required: true,
      trim: true
    },
    modulo: {
      type: String,
      required: true,
      enum: ["CLINICA", "PROFISSIONAL", "ESPECIALIDADE", "SISTEMA"],
      trim: true
    },
    detalhes: {
      type: mongoose.Schema.Types.Mixed,
      required: true
    }
  },
  {
    timestamps: true,
    versionKey: false
  }
);

export default mongoose.model("LogAuditoria", logAuditoriaSchema);