import mongoose from "mongoose";

const administradorSchema = new mongoose.Schema(
  {
    nome: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    senha: { type: String, required: true },
    permissoes: { type: [String], default: [] }
  },
  { timestamps: true, versionKey: false }
);

export default mongoose.model("Administrador", administradorSchema);
