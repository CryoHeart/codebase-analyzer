import { Router } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import fsPromises from "fs/promises";
import crypto from "crypto";
import unzipper from "unzipper";
import { fileURLToPath } from "url";
import { analyzeWorkspace } from "../services/analyze.service.js";

const router = Router();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const UPLOADS_DIR = path.join(__dirname, "..", "uploads");
const WORKSPACES_DIR = path.join(__dirname, "..", "workspaces");
const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB

fs.mkdirSync(UPLOADS_DIR, { recursive: true });
fs.mkdirSync(WORKSPACES_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    const id = crypto.randomBytes(8).toString("hex");
    cb(null, `${Date.now()}-${id}-${file.originalname}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: (req, file, cb) => {
    const ok = file.originalname.toLowerCase().endsWith(".zip");
    cb(ok ? null : new Error("Only .zip files are allowed"), ok);
  },
});

// POST /analyze - upload and analyze a zipped project
router.post("/", upload.single("project"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "Missing upload field: project" });

    const workspaceId = crypto.randomBytes(8).toString("hex");
    const workspacePath = path.join(WORKSPACES_DIR, workspaceId);
    fs.mkdirSync(workspacePath, { recursive: true });

    // Unzip uploaded file
    await fs
      .createReadStream(req.file.path)
      .pipe(unzipper.Extract({ path: workspacePath }))
      .promise();

    // Remove uploaded zip after extraction
    fsPromises.unlink(req.file.path).catch(() => {});

    // Analyze workspace
    const report = await analyzeWorkspace(workspacePath);
    res.json({ workspaceId, report });
  } catch (err) {
    console.error("Analyze error:", err);
    res.status(500).json({ error: err.message || "Server error" });
  }
});

export default router;