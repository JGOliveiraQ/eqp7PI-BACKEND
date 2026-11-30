import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import Administrador from "./src/models/Administrador.js";

async function criarAdmin() {
  try {
    const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
    if (!uri) {
      console.error("Erro: MONGO_URI não configurado no .env");
      process.exit(1);
    }

    const email = String(process.env.ADMIN_EMAIL || "").trim().toLowerCase();
    const senhaPura = String(process.env.ADMIN_SENHA || "");

    if (!email || !senhaPura) {
      console.error("Erro: defina ADMIN_EMAIL e ADMIN_SENHA no .env antes de rodar este script.");
      process.exit(1);
    }

    if (senhaPura.length < 8) {
      console.error("Erro: ADMIN_SENHA deve ter pelo menos 8 caracteres.");
      process.exit(1);
    }

    await mongoose.connect(uri);

    const senhaHash = await bcrypt.hash(senhaPura, 10);
    const existe = await Administrador.findOne({ email });

    if (existe) {
      existe.senha = senhaHash;
      await existe.save();
      console.log("Senha do administrador atualizada a partir de ADMIN_SENHA.");
      console.log("E-mail: " + email);
      process.exit(0);
    }

    await Administrador.create({
      nome: "Administrador Geral",
      email,
      senha: senhaHash
    });

    console.log("=== ADMINISTRADOR CRIADO COM SUCESSO! ===");
    console.log("E-mail: " + email);
    console.log("A senha foi lida de ADMIN_SENHA e não é exibida aqui.");
    process.exit(0);
  } catch (erro) {
    console.error("Erro ao criar admin:", erro);
    process.exit(1);
  }
}

criarAdmin();
