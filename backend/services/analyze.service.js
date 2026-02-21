import path from "path";
import fs from "fs/promises";
import { glob } from "glob";

const CODE_GLOBS = ["**/*.js", "**/*.jsx", "**/*.ts", "**/*.tsx"];

const IGNORE = [
  "**/node_modules/**",
  "**/dist/**",
  "**/build/**",
  "**/.git/**",
  "**/.next/**",
  "**/coverage/**",
  "**/out/**",
];

function countMatches(text, regex) {
  const m = text.match(regex);
  return m ? m.length : 0;
}

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

export async function analyzeWorkspace(workspacePath) {
  const files = await glob(CODE_GLOBS, { cwd: workspacePath, ignore: IGNORE, nodir: true });

  const fileReports = [];

  let totalLines = 0;
  let totalFunctions = 0;

  for (const rel of files) {
    const full = path.join(workspacePath, rel);

    let content = "";
    try {
      content = await fs.readFile(full, "utf8");
    } catch {
      // skip unreadable files
      continue;
    }

    const lines = content.split(/\r?\n/).length;
    totalLines += lines;

    // Heuristic function count (v1)
    const fnCount =
      countMatches(content, /\bfunction\b/g) +
      countMatches(content, /=>/g) +
      countMatches(content, /\bclass\b/g);

    totalFunctions += fnCount;

    // Heuristic branching count (v1)
    const branchCount =
      countMatches(content, /\bif\b/g) +
      countMatches(content, /\bfor\b/g) +
      countMatches(content, /\bwhile\b/g) +
      countMatches(content, /\bswitch\b/g) +
      countMatches(content, /\bcase\b/g) +
      countMatches(content, /\bcatch\b/g);

    const complexityScore = clamp(
      Math.round(lines * 0.2 + fnCount * 2 + branchCount * 1.5),
      0,
      9999
    );

    fileReports.push({
      file: rel,
      lines,
      functions: fnCount,
      branches: branchCount,
      complexityScore,
    });
  }

  const totalFiles = fileReports.length;
  const avgComplexity = totalFiles
    ? Math.round(fileReports.reduce((s, f) => s + f.complexityScore, 0) / totalFiles)
    : 0;

  let grade = "A";
  if (avgComplexity > 180) grade = "D";
  else if (avgComplexity > 120) grade = "C";
  else if (avgComplexity > 70) grade = "B";

  return {
    summary: {
      totalFiles,
      totalLines,
      totalFunctions,
      avgComplexity,
      grade,
    },
    topComplex: [...fileReports].sort((a, b) => b.complexityScore - a.complexityScore).slice(0, 10),
    largestFiles: [...fileReports].sort((a, b) => b.lines - a.lines).slice(0, 10),
  };
}