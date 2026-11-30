import "dotenv/config";
import express from "express";
import cors from "cors";
import { connectDB } from "./config/db.js";
import routes from "./routes/index.js";
import { errorHandler } from "./middlewares/errorHandler.js";
import { iniciarLembretesAgendamento } from "./services/lembreteAgendamento.js";

const app = express();
const PORT = process.env.PORT || 5000;

const origensPermitidas = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((origem) => origem.trim()).filter(Boolean)
  : null;

app.use(cors(origensPermitidas ? { origin: origensPermitidas } : {}));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));

app.use("/api", routes);

app.use(errorHandler);

await connectDB();

const server = app.listen(PORT, () => {
  iniciarLembretesAgendamento();
});
const handleShutdown = () => server.close(() => process.exit(0));

process.on("SIGINT", handleShutdown);
process.on("SIGTERM", handleShutdown);

