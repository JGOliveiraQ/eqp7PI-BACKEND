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

    await mongoose.connect(uri);
    
    const email = "admin@sauderecife.pe.gov.br";
    const senhaPura = "Admin123*";
    
    const existe = await Administrador.findOne({ email });
    if (existe) {
      console.log("Administrador já existe!");
      process.exit(0);
    }

    const senhaHash = await bcrypt.hash(senhaPura, 10);
    
    await Administrador.create({
      nome: "Administrador Geral",
      email,
      senha: senhaHash
    });

    console.log("=== ADMINISTRADOR CRIADO COM SUCESSO! ===");
    console.log("E-mail: " + email);
    console.log("Senha:  " + senhaPura);
    process.exit(0);
  } catch (erro) {
    console.error("Erro ao criar admin:", erro);
    process.exit(1);
  }
}

criarAdmin();