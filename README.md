# Saúde Recife — Backend

API REST do Saúde Recife para autenticação, clínicas, especialidades, profissionais, disponibilidade e agendamentos. A API usa MongoDB para persistência e JWT para autorização por perfil.

## Tecnologias

- Node.js e Express
- MongoDB e Mongoose
- JSON Web Token e bcryptjs
- Google GenAI para triagem orientativa opcional

## Execução local

Requer Node.js 18+ e uma instância MongoDB acessível.

```powershell
cd eqp7PI-BACKEND-main
npm install
Copy-Item .env.example .env
npm run dev
```

A API é exposta em `http://localhost:5000/api`.

```powershell
npm run lint
```

## Ambiente

Crie `.env` a partir de `.env.example`:

```env
PORT=5000
MONGO_URI=mongodb+srv://usuario:senha@cluster.mongodb.net/saude_recife
JWT_SECRET=uma_chave_secreta_forte
GEMINI_API_KEY=opcional
```

`MONGO_URI` (ou `MONGODB_URI`) e `JWT_SECRET` são obrigatórias. Sem URI, a API falha na inicialização; ela não cria banco temporário.

## Scripts

```text
npm run dev                # Desenvolvimento com nodemon
npm start                  # Execução da API
npm run lint               # Análise estática
```

Não há scripts de seed ou dados de demonstração. Clínicas, especialidades e profissionais devem ser cadastrados pela API com um administrador autenticado.

## Endpoints

- `GET /api/health` e `GET /api/openapi.json`
- `POST /api/auth/cadastro`, `/login`, `/login-medico`, `/login-admin`
- `GET|PUT /api/auth/perfil`
- `GET|POST|PUT /api/medicos`
- `GET|POST|PUT /api/clinicas`
- `GET|POST /api/especialidades`
- `GET|POST /api/disponibilidades`
- `GET|POST|PUT /api/agendamentos`
- `POST /api/ia/triagem`
- `GET /api/admin/resumo`

## Estrutura

```text
src/
├── config/        # Conexão com MongoDB
├── controllers/   # Regras de negócio e respostas HTTP
├── middlewares/   # Autenticação, autorização e erros
├── models/        # Modelos Mongoose
├── routes/        # Endpoints
├── openapi.js     # Documento OpenAPI
└── server.js      # Inicialização
```
