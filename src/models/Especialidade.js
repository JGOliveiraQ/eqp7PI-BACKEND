import mongoose from "mongoose";

const especialidadeSchema = new mongoose.Schema(
  {
    nome: { type: String, required: true, unique: true, trim: true },
    descricao: { type: String, default: "", trim: true },
    ativo: { type: Boolean, default: true }
  },
  { timestamps: true, versionKey: false }
);

export default mongoose.model("Especialidade", especialidadeSchema);
