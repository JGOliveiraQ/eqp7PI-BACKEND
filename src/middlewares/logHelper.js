import LogAuditoria from "../models/LogAuditoria.js";

export const registrarLog = async (adminId, acao, modulo, detalhes) => {
  try {
    if (!adminId || !acao || !modulo || !detalhes) {
      console.warn("registrarLog: Parâmetros incompletos fornecidos.");
      return;
    }
    await LogAuditoria.create({
      usuario: adminId,
      acao,
      modulo,
      detalhes
    });
  } catch (error) {
    console.error("Erro ao registrar log de auditoria:", error);
  }
};
