import "dotenv/config";
import mongoose from "mongoose";
import Agendamento from "./src/models/Agendamento.js";

const STATUS_ATIVOS = ["Confirmado", "Em andamento", "Concluido"];

async function sincronizarIndices() {
  try {
    const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
    if (!uri) {
      console.error("Erro: MONGO_URI não configurado no .env");
      process.exit(1);
    }

    await mongoose.connect(uri);

    const duplicados = await Agendamento.aggregate([
      { $match: { status: { $in: STATUS_ATIVOS } } },
      {
        $group: {
          _id: { profissionalId: "$profissionalId", dataHora: "$dataHora" },
          total: { $sum: 1 }
        }
      },
      { $match: { total: { $gt: 1 } } }
    ]);

    if (duplicados.length > 0) {
      console.error("Há agendamentos ativos duplicados no mesmo horário. Resolva antes de atualizar o índice:");
      duplicados.forEach((item) => {
        console.error(`- profissional ${item._id.profissionalId} em ${item._id.dataHora?.toISOString?.() || item._id.dataHora} (${item.total})`);
      });
      process.exit(1);
    }

    const antes = (await Agendamento.collection.indexes()).map((indice) => indice.name).join(", ");
    console.log("Índices antes: " + antes);

    await Agendamento.syncIndexes();

    const depois = (await Agendamento.collection.indexes()).map((indice) => indice.name).join(", ");
    console.log("Índices depois: " + depois);
    console.log("Índice do Agendamento atualizado. Horários cancelados podem ser reservados de novo.");
    await mongoose.disconnect();
    process.exit(0);
  } catch (erro) {
    console.error("Erro ao sincronizar índices:", erro);
    process.exit(1);
  }
}

sincronizarIndices();
