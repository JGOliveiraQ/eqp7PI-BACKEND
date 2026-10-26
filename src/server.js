import "dotenv/config";
import express from "express";
import cors from "cors";
import { connectDB } from "./config/db.js";
import routes from "./routes/index.js";
import { errorHandler } from "./middlewares/errorHandler.js";

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api", routes);

app.use(errorHandler);

await connectDB();

const server = app.listen(PORT);
const handleShutdown = () => server.close(() => process.exit(0));

process.on("SIGINT", handleShutdown);
process.on("SIGTERM", handleShutdown);

