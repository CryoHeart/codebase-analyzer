import { Router } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import unzipper from "unzipper";
import { fileURLToPath } from "url";
import { analyzeWorkspace } from "../services/analyze.service.js";

const router = Router();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const uploadsDir = path.join(__dirname, "..", "uploads");
const workspacesDir = path.join(__dirname, "..", "workspaces");
fs.mkdirSync(uploadsDir, { recursive: true });
fs.mkdirSync(workspacesDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const id = crypto.randomBytes(8).toString("hex");
    cb(null, `${Date.now()}-${id}-${file.originalname}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ok = file.originalname.toLowerCase().endsWith(".zip");
    cb(ok ? null : new Error("Only .zip files are allowed"), ok);
  },
});

router.post("/", upload.single("project"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "Missing upload field: project" });

    const workspaceId = crypto.randomBytes(8).toString("hex");
    const workspacePath = path.join(workspacesDir, workspaceId);
    fs.mkdirSync(workspacePath, { recursive: true });

    await fs
      .createReadStream(req.file.path)
      .pipe(unzipper.Extract({ path: workspacePath }))
      .promise();

    const report = await analyzeWorkspace(workspacePath);
    res.json({ workspaceId, report });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || "Server error" });
  }
});

export default router;