import express from "express";
import cors from "cors";
import analyzeRouter from "./routes/analyze.route.js";

const app = express();
app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.json({ ok: true, service: "codebase-analyzer" });
});

app.use("/analyze", analyzeRouter);

const PORT = 3001;
app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on port ${PORT}`);
});