
import "dotenv/config";
import express from "express";
import cors from "cors";
import dashboardRouter from "./api/dashboard.js";

const app = express();
const PORT = Number(process.env.PORT ?? 4000);

app.use(cors({
    origin: "http://localhost:3000",
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type"],
}));
app.use(express.json());

app.get("/health", (_req, res) => {
    res.json({ status: "ok", service: "Synapse API" });
});

app.use("/api/dashboard", dashboardRouter);

app.listen(PORT, () => {
    console.log(`Synapse API running at http://localhost:${PORT}`);
});

export default app;
