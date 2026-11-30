import mongoose from "mongoose";

const pacienteSchema = new mongoose.Schema(
  {
    nome: {
      type: String,
      required: true,
      trim: true
    },
    cpf: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      set: (valor) => String(valor).replace(/\D/g, "")
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },
    senha: {
      type: String,
      required: true
    },
    dataNascimento: {
      type: Date
    },
    telefone: {
      type: String,
      trim: true,
      default: ""
    },
    preferenciasPrivacidade: {
      ocultarDetalhesNotificacoes: {
        type: Boolean,
        default: false
      },
      compartilharDadosUso: {
        type: Boolean,
        default: false
      },
      notificacoesAgendamento: {
        type: Boolean,
        default: true
      },
      lembretesConsulta: {
        type: Boolean,
        default: true
      },
      notificacoesSuporte: {
        type: Boolean,
        default: true
      },
      notificacoesGerais: {
        type: Boolean,
        default: true
      }
    },
    preferenciasAcessibilidade: {
      temaEscuro: {
        type: Boolean,
        default: false
      },
      modoVisao: {
        type: String,
        enum: ["padrao", "daltonismo_vermelho_verde", "daltonismo_azul_amarelo", "baixa_visao", "alto_contraste"],
        default: "padrao"
      }
    },
    dadosSaude: {
      condicoesConhecidas: {
        type: [String],
        default: []
      },
      situacaoCondicoes: {
        type: String,
        enum: ["informadas", "nenhuma_listada", "nao_sei", "nao_informado"],
        default: "nao_informado"
      },
      outraCondicao: {
        type: String,
        trim: true,
        maxlength: 120,
        default: ""
      },
      usoMedicacaoContinua: {
        type: String,
        enum: ["sim", "nao", "nao_sei", "nao_informado"],
        default: "nao_informado"
      },
      alergiasMedicamentos: {
        type: String,
        enum: ["sim", "nao", "nao_sei", "nao_informado"],
        default: "nao_informado"
      },
      sintomasRecentes: {
        type: [String],
        default: []
      },
      objetivoAtendimento: {
        type: String,
        enum: ["agendar_consultas", "acompanhar_saude", "segunda_opiniao", "obter_informacoes", "nao_informado"],
        default: "nao_informado"
      },
      consentimentoArmazenamento: {
        type: Boolean,
        default: false
      },
      consentimentoArmazenamentoEm: {
        type: Date
      }
    },
    fotoUrl: {
      type: String,
      default: ""
    },
    tipo: {
      type: String,
      enum: ["PACIENTE"],
      default: "PACIENTE"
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

pacienteSchema.methods.toPublicJSON = function toPublicJSON() {
  const paciente = this.toObject();
  delete paciente.senha;
  delete paciente.dadosSaude;
  return paciente;
};

const Paciente = mongoose.model("Paciente", pacienteSchema);

export default Paciente;

