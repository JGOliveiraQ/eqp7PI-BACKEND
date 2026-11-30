# Saúde Recife — Backend

API REST do Saúde Recife. Responsável por autenticação, clínicas, especialidades, profissionais, disponibilidade, agendamentos, notificações, suporte e assistentes de IA. Usa MongoDB com Mongoose e autenticação JWT por perfil.

## Tecnologias

- Node.js e Express
- MongoDB e Mongoose
- JSON Web Token e bcryptjs
- Google GenAI (opcional)
- node-cron (lembretes de consulta)
- web-push (notificações)

## Estrutura

```text
src/config/        conexão com MongoDB
src/controllers/   regras de negócio e respostas HTTP
src/middlewares/   autenticação, autorização e erros
src/models/        modelos Mongoose
src/routes/        endpoints
src/services/      agendamento de lembretes
src/utils/         notificações e helpers
src/openapi.js     documento OpenAPI
src/server.js      inicialização da API
```

## Pré-requisitos

- Node.js 20 ou superior
- MongoDB Accessível (Atlas ou outro)

## Instalação e execução local

```powershell
npm install
Copy-Item .env.example .env
npm run dev
```

A API fica disponível em `http://localhost:5000/api`. O health check está em `GET /api/health`.

## Variáveis de ambiente

Crie `.env` a partir de `.env.example`:

| Variável | Descrição |
| --- | --- |
| `PORT` | Porta HTTP (Render define automaticamente) |
| `MONGO_URI` | String de conexão do MongoDB |
| `JWT_SECRET` | Segredo para assinar tokens |
| `GEMINI_API_KEY` | Opcional; habilita os assistentes de IA |
| `CORS_ORIGIN` | Origens permitidas, separadas por vírgula |
| `VAPID_PUBLIC_KEY` | Chave pública de Web Push |
| `VAPID_PRIVATE_KEY` | Chave privada de Web Push |
| `VAPID_SUBJECT` | Identificador do remetente push |
| `ADMIN_EMAIL` | Usado por `seed-admin.js` |
| `ADMIN_SENHA` | Usado por `seed-admin.js` |

Se `CORS_ORIGIN` não for definida, o CORS permanece aberto (comportamento de desenvolvimento). Em produção, defina a URL do frontend na Vercel.

## Scripts

```text
npm run dev      # desenvolvimento com nodemon
npm start        # execução da API
npm run lint     # análise estática
```

Scripts de apoio:

```text
node seed-admin.js       # cria/atualiza o administrador a partir de ADMIN_EMAIL/ADMIN_SENHA
node seed-test-data.js   # recria dados fictícios de demonstração
node sync-indexes.js     # sincroniza índices do MongoDB
```

## Dados de demonstração

`seed-test-data.js` cria clínicas, especialidades, profissionais, pacientes, agendamentos e chamados de suporte fictícios. As contas de demonstração são recriadas com senhas conhecidas e devem ser usadas apenas em ambiente de desenvolvimento.

## Endpoints principais

- `GET /api/health`, `GET /api/openapi.json`
- `POST /api/auth/cadastro`, `/login`, `/login-medico`, `/login-admin`
- `GET|PUT /api/auth/perfil`
- `GET /api/medicos`, `/api/clinicas`, `/api/especialidades`
- `GET|POST /api/disponibilidades`
- `GET|POST /api/agendamentos`
- `GET|PUT /api/notificacoes`
- `POST|GET /api/suporte/...`
- `POST /api/ia/triagem`, `/api/ia/agendamento`
- `GET /api/admin/...`

## Publicação no Render

1. Crie um **Web Service** apontando para este repositório/pasta.
2. Runtime: **Node**.
3. Build Command: `npm install`.
4. Start Command: `npm start`.
5. Health Check Path: `/api/health`.
6. Cadastre as variáveis de ambiente listadas acima no painel do Render.

O arquivo `render.yaml` traz essa configuração como referência. Não publique segredos no repositório; use o painel de variáveis do Render.

## Observações de produção

- Sem `MONGO_URI`, a API não inicia.
- Notificações push exigem as chaves VAPID e HTTPS.
- O limite do corpo JSON é 1 MB (para aceitar fotos em base64 no perfil).
- Agendamentos e preferências ficam persistidos no MongoDB.
- Não versionar `.env` nem scripts locais com credenciais.
