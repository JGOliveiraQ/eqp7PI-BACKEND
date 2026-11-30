import mongoose from "mongoose";
import "./Clinica.js";

const profissionalSchema = new mongoose.Schema(
  {
    nome: {
      type: String,
      required: true,
      trim: true
    },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true
    },
    senha: {
      type: String,
      required: true,
      trim: true
    },
    crm: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    especialidade: {
      type: String,
      required: true,
      trim: true
    },
    bio: {
      type: String,
      default: "",
      trim: true
    },
    fotoUrl: {
      type: String,
      default: ""
    },
    clinicaId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Clinica",
      required: true
    },
    atendeTelemedicina: {
      type: Boolean,
      default: false
    },
    preferenciasPrivacidade: {
      ocultarDetalhesNotificacoes: { type: Boolean, default: false },
      notificacoesAgendamento: { type: Boolean, default: true },
      lembretesConsulta: { type: Boolean, default: true },
      notificacoesSuporte: { type: Boolean, default: true }
    },
    preferenciasAcessibilidade: {
      temaEscuro: { type: Boolean, default: false },
      modoVisao: {
        type: String,
        enum: ["padrao", "daltonismo_vermelho_verde", "daltonismo_azul_amarelo", "baixa_visao", "alto_contraste"],
        default: "padrao"
      }
    }
  },
  {
    versionKey: false
  }
);

const Profissional = mongoose.model("Profissional", profissionalSchema);

export default Profissional;

