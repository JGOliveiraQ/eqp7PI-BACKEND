<div align="center">

# Saúde Recife — Backend

**API REST para autenticação, agendamentos, profissionais, notificações e assistentes de IA.**

![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-000000?style=for-the-badge&logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-47A248?style=for-the-badge&logo=mongodb&logoColor=white)
![JWT](https://img.shields.io/badge/JWT-000000?style=for-the-badge&logo=jsonwebtokens&logoColor=white)
![Gemini](https://img.shields.io/badge/Google_Gemini-4285F4?style=for-the-badge&logo=googlegemini&logoColor=white)
![Web Push](https://img.shields.io/badge/Web_Push-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white)

</div>

## Sobre

API REST do **Saúde Recife**, responsável por autenticação, clínicas, especialidades, profissionais, disponibilidade, agendamentos, notificações, suporte e assistentes de IA. Usa MongoDB com Mongoose e autenticação JWT por perfil.

## Funcionalidades

- Cadastro e login de pacientes, profissionais e administradores.
- Autenticação JWT e autorização por perfil.
- CRUD de clínicas, especialidades, profissionais e disponibilidades.
- Agendamento e acompanhamento de consultas.
- Notificações e lembretes com `node-cron`.
- Web Push com chaves VAPID.
- Chat de suporte e chamados.
- Assistente de IA para triagem e agendamento (Google GenAI, opcional).
- Painel administrativo e logs de auditoria.
- Documento OpenAPI em `/api/openapi.json`.
- Health check em `/api/health`.

## Stack

| Camada | Tecnologias |
|---|---|
| Runtime | Node.js 20+, Express 4 |
| Banco | MongoDB + Mongoose 8 |
| Autenticação | JWT + bcryptjs |
| IA | `@google/genai` (opcional) |
| Notificações | `web-push`, `node-cron` |
| Documentação | OpenAPI 3 |

## Estrutura

```text
.
├── src/
│   ├── config/           # conexão com MongoDB
│   ├── controllers/      # regras de negócio e respostas HTTP
│   ├── middlewares/      # autenticação, autorização e erros
│   ├── models/           # modelos Mongoose
│   ├── routes/           # endpoints
│   ├── services/         # lembretes de agendamento
│   ├── utils/            # notificações e helpers
│   ├── openapi.js        # documento OpenAPI
│   └── server.js         # inicialização
├── seed-admin.js
├── seed-test-data.js
├── sync-indexes.js
├── render.yaml
└── package.json
```

## Como executar

### Pré-requisitos

- Node.js 20+
- MongoDB acessível (Atlas ou local)

### Instalação

```bash
git clone https://github.com/JGOliveiraQ/eqp7PI-BACKEND.git
cd eqp7PI-BACKEND
npm install
cp .env.example .env
npm run dev
```

A API fica em `http://localhost:5000/api`.

### Variáveis de ambiente

| Variável | Descrição |
|---|---|
| `PORT` | Porta HTTP (o Render define automaticamente) |
| `MONGO_URI` | String de conexão do MongoDB |
| `JWT_SECRET` | Segredo para assinar tokens |
| `GEMINI_API_KEY` | Opcional; habilita os assistentes de IA |
| `CORS_ORIGIN` | Origens permitidas, separadas por vírgula |
| `VAPID_PUBLIC_KEY` | Chave pública de Web Push |
| `VAPID_PRIVATE_KEY` | Chave privada de Web Push |
| `VAPID_SUBJECT` | Identificador do remetente push |

Se `CORS_ORIGIN` não for definida, o CORS permanece aberto (comportamento de desenvolvimento).

## Scripts

| Comando | Descrição |
|---|---|
| `npm run dev` | Desenvolvimento com nodemon |
| `npm start` | Execução da API |
| `npm run lint` | Análise estática |
| `node seed-admin.js` | Cria/atualiza o administrador |
| `node seed-test-data.js` | Recria dados fictícios |
| `node sync-indexes.js` | Sincroniza índices do MongoDB |

## Endpoints principais

| Método | Rota | Descrição |
|---|---|---|
| `GET` | `/api/health` | Health check |
| `GET` | `/api/openapi.json` | Especificação OpenAPI |
| `POST` | `/api/auth/cadastro` | Cadastro |
| `POST` | `/api/auth/login` | Login de paciente |
| `POST` | `/api/auth/login-medico` | Login de profissional |
| `POST` | `/api/auth/login-admin` | Login de administrador |
| `GET/PUT` | `/api/auth/perfil` | Perfil autenticado |
| `GET` | `/api/medicos` | Profissionais |
| `GET` | `/api/clinicas` | Clínicas |
| `GET` | `/api/especialidades` | Especialidades |
| `GET/POST` | `/api/disponibilidades` | Disponibilidade |
| `GET/POST` | `/api/agendamentos` | Agendamentos |
| `GET/PUT` | `/api/notificacoes` | Notificações |
| `POST/GET` | `/api/suporte/...` | Suporte |
| `POST` | `/api/ia/triagem` | Triagem com IA |
| `POST` | `/api/ia/agendamento` | Agendamento com IA |
| `GET` | `/api/admin/...` | Painel administrativo |

## Observações de produção

- Sem `MONGO_URI`, a API não inicia.
- Notificações push exigem as chaves VAPID e HTTPS.
- O limite do corpo JSON é 1 MB (para aceitar fotos em base64 no perfil).
- Agendamentos e preferências ficam persistidos no MongoDB.
- Não versionar `.env` nem scripts locais com credenciais.

## Deploy no Render

O repositório inclui `render.yaml`. Configure `MONGO_URI`, `JWT_SECRET`, `CORS_ORIGIN`, `GEMINI_API_KEY` e as chaves VAPID no painel do Render.

## Frontend

A aplicação que consome esta API está em [eqp7PI-FRONTEND](https://github.com/JGOliveiraQ/eqp7PI-FRONTEND).

---

Projeto acadêmico — **Saúde Recife / Equipe 7**.
