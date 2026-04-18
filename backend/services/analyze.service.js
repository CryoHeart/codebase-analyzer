import path from "path";
import fs from "fs/promises";
import { glob } from "glob";

/**
 * File patterns to include in analysis.
 */
const CODE_GLOBS = ["**/*.js", "**/*.jsx", "**/*.ts", "**/*.tsx"];

/**
 * Patterns to ignore during analysis.
 */
const IGNORE = [
  "**/node_modules/**",
  "**/dist/**",
  "**/build/**",
  "**/.git/**",
  "**/.next/**",
  "**/coverage/**",
  "**/out/**",
];

// Complexity weights
const LINE_WEIGHT = 0.2;
const FN_WEIGHT = 2;
const BRANCH_WEIGHT = 1.5;
const MAX_COMPLEXITY = 9999;

function countMatches(text, regex) {
  const m = text.match(regex);
  return m ? m.length : 0;
}

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

/**
 * Analyze a workspace directory for code complexity and size.
 * @param {string} workspacePath
 * @returns {Promise<object>} Report object
 */
export async function analyzeWorkspace(workspacePath) {
  const files = await glob(CODE_GLOBS, { cwd: workspacePath, ignore: IGNORE, nodir: true });

  // Parallelize file reads for performance
  const fileReports = await Promise.all(files.map(async (rel) => {
    const full = path.join(workspacePath, rel);
    let content = "";
    try {
      content = await fs.readFile(full, "utf8");
    } catch {
      // skip unreadable files
      return null;
    }
    if (!content.trim()) return null; // skip empty files

    const lines = content.split(/\r?\n/).length;

    // Heuristic function count (v1)
    const fnCount =
      countMatches(content, /\bfunction\b/g) +
      countMatches(content, /=>/g) +
      countMatches(content, /\bclass\b/g);

    // Heuristic branching count (v1)
    const branchCount =
      countMatches(content, /\bif\b/g) +
      countMatches(content, /\bfor\b/g) +
      countMatches(content, /\bwhile\b/g) +
      countMatches(content, /\bswitch\b/g) +
      countMatches(content, /\bcase\b/g) +
      countMatches(content, /\bcatch\b/g);

    const complexityScore = clamp(
      Math.round(lines * LINE_WEIGHT + fnCount * FN_WEIGHT + branchCount * BRANCH_WEIGHT),
      0,
      MAX_COMPLEXITY
    );

    return {
      file: rel,
      lines,
      functions: fnCount,
      branches: branchCount,
      complexityScore,
    };
  }));

  // Remove nulls (unreadable/empty files)
  const filteredReports = fileReports.filter(Boolean);

  const totalFiles = filteredReports.length;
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