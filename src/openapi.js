export const openapi = {
  openapi: "3.0.3",
  info: { title: "Saúde Recife API", version: "1.0.0", description: "API REST do MVP Saúde Recife." },
  servers: [{ url: "/api", description: "Servidor atual" }],
  components: {
    securitySchemes: { bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" } },
    schemas: {
      Error: { type: "object", properties: { message: { type: "string" } } },
      Agendamento: { type: "object", required: ["profissionalId", "clinicaId", "dataHora"], properties: { profissionalId: { type: "string" }, clinicaId: { type: "string" }, dataHora: { type: "string", format: "date-time" }, tipo: { type: "string", enum: ["Presencial", "Telemedicina"] } } }
    }
  },
  paths: {
    "/health": { get: { summary: "Status do serviço", responses: { 200: { description: "API disponível" } } } },
    "/auth/cadastro": { post: { summary: "Cadastrar paciente", responses: { 201: { description: "Paciente criado" }, 400: { description: "Dados inválidos" } } } },
    "/auth/login": { post: { summary: "Login de paciente", responses: { 200: { description: "JWT emitido" }, 401: { description: "Credenciais inválidas" } } } },
    "/clinicas": { get: { summary: "Pesquisar clínicas", parameters: [{ name: "busca", in: "query", schema: { type: "string" } }], responses: { 200: { description: "Lista de clínicas" } } }, post: { summary: "Cadastrar clínica", security: [{ bearerAuth: [] }], responses: { 201: { description: "Clínica criada" } } } },
    "/especialidades": { get: { summary: "Listar especialidades", responses: { 200: { description: "Lista de especialidades" } } }, post: { summary: "Cadastrar especialidade", security: [{ bearerAuth: [] }], responses: { 201: { description: "Especialidade criada" } } } },
    "/medicos": { get: { summary: "Consultar profissionais", parameters: [{ name: "busca", in: "query", schema: { type: "string" } }, { name: "especialidade", in: "query", schema: { type: "string" } }, { name: "clinicaId", in: "query", schema: { type: "string" } }], responses: { 200: { description: "Lista de profissionais" } } }, post: { summary: "Cadastrar profissional", security: [{ bearerAuth: [] }], responses: { 201: { description: "Profissional criado" } } } },
    "/disponibilidades": { get: { summary: "Consultar horários", parameters: [{ name: "profissionalId", in: "query", schema: { type: "string" } }, { name: "data", in: "query", schema: { type: "string", format: "date" } }], responses: { 200: { description: "Horários livres" } } } },
    "/agendamentos": { post: { summary: "Agendar consulta", security: [{ bearerAuth: [] }], requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/Agendamento" } } } }, responses: { 201: { description: "Consulta confirmada" }, 409: { description: "Horário indisponível" } } } },
    "/agendamentos/meus-agendamentos": { get: { summary: "Consultar agendamentos do paciente", security: [{ bearerAuth: [] }], responses: { 200: { description: "Lista de agendamentos" } } } }
  }
};
