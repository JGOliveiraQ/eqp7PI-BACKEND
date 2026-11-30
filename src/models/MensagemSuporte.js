import mongoose from "mongoose";

const mensagemSuporteSchema = new mongoose.Schema(
  {
    chamadoId: { type: mongoose.Schema.Types.ObjectId, ref: "ChamadoSuporte", required: true, index: true },
    remetenteTipo: { type: String, enum: ["paciente", "admin"], required: true },
    remetenteId: { type: mongoose.Schema.Types.ObjectId, required: true },
    texto: { type: String, required: true, trim: true, maxlength: 2000 },
    lidaPaciente: { type: Boolean, default: false },
    lidaAdmin: { type: Boolean, default: false },
  },
  { timestamps: true, versionKey: false }
);

mensagemSuporteSchema.index({ chamadoId: 1, createdAt: 1 });

export default mongoose.model("MensagemSuporte", mensagemSuporteSchema);
