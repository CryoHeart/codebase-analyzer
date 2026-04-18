import { useMemo, useState, useEffect } from "react";
import "./App.css";
import Table from "./Table";

type FileReport = {
  file: string;
  lines: number;
  functions: number;
  branches: number;
  complexityScore: number;
};

type Report = {
  summary: {
    totalFiles: number;
    totalLines: number;
    totalFunctions: number;
    avgComplexity: number;
    grade: string;
  };
  topComplex: FileReport[];
  largestFiles: FileReport[];
};

export default function App() {
  const [zipFile, setZipFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>("");
  const [report, setReport] = useState<Report | null>(null);
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    return (localStorage.getItem("theme") as "light" | "dark") || "light";
  });

  useEffect(() => {
    localStorage.setItem("theme", theme);
  }, [theme]);

  const canAnalyze = useMemo(() => !!zipFile && !loading, [zipFile, loading]);

  async function analyze() {
    if (!zipFile) return;

    setLoading(true);
    setError("");
    setReport(null);

    try {
      if (zipFile.size > 10 * 1024 * 1024) {
        throw new Error("File too large (max 10MB)");
      }
      const form = new FormData();
      form.append("project", zipFile);

      const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:3001/analyze";
      const res = await fetch(apiUrl, {
        method: "POST",
        body: form,
      });

      if (!res.ok) {
        const msg = await res.text();
        throw new Error(msg || `Request failed (${res.status})`);
      }

      const data = await res.json();
      setReport(data.report as Report);
    } catch (e: any) {
      setError(e?.message ?? "Something went wrong. Please try again or check the server.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="app" data-theme={theme}>
      <div className="page">
        <header className="header">
          <div>
            <h1>Codebase Complexity Analyzer</h1>
            <p>Upload a .zip of a JS/TS project and get a complexity report.</p>
          </div>

          <div className="headerRight">
            <div className="badges">
              <span className="badge">Local</span>
              <span className="badge">No API</span>
              <span className="badge">v1 heuristic</span>
            </div>

            <button
              type="button"
              className="themeBtn"
              onClick={() => setTheme(theme === "light" ? "dark" : "light")}
              aria-label="Toggle theme"
            >
              {theme === "light" ? "🌙 Dark" : "☀️ Light"}
            </button>
          </div>
        </header>

        <section className="card">
          <div className="row">
            <div className="fileRow">
              <label htmlFor="zip-upload" className="visually-hidden">Upload zip file</label>
              <input
                id="zip-upload"
                type="file"
                accept=".zip"
                onChange={(e) => setZipFile(e.target.files?.[0] ?? null)}
                disabled={loading}
                aria-label="Upload zip file"
              />
              {zipFile && <span className="small">{zipFile.name}</span>}
            </div>

            <button disabled={!canAnalyze} onClick={analyze} aria-busy={loading}>
              {loading ? (
                <span className="spinner" aria-label="Loading" />
              ) : (
                "Analyze"
              )}
            </button>
          </div>

          {zipFile && (
            <div className="meta">
              Selected: <b>{zipFile.name}</b> ({Math.round(zipFile.size / 1024)} KB)
            </div>
          )}

          {error && <div className="error" role="alert">{error}</div>}
        </section>

        {report && (
          <main className="grid">
            <section className="card">
              <h2 className="sectionTitle">Summary</h2>

              <div className="gradePill">
                <span className="dot"></span>
                <span>
                  Grade: <b>{report.summary.grade}</b>
                </span>
              </div>

              <div style={{ height: 12 }} />

              <div className="summary">
                <div className="metric">
                  <div className="metricLabel">Total files</div>
                  <div className="metricValue">{report.summary.totalFiles}</div>
                </div>

                <div className="metric">
                  <div className="metricLabel">Total lines</div>
                  <div className="metricValue">{report.summary.totalLines}</div>
                </div>

                <div className="metric">
                  <div className="metricLabel">Total functions</div>
                  <div className="metricValue">{report.summary.totalFunctions}</div>
                </div>

                <div className="metric">
                  <div className="metricLabel">Avg complexity</div>
                  <div className="metricValue">{report.summary.avgComplexity}</div>
                </div>
              </div>
            </section>

            <section className="card">
              <h2 className="sectionTitle">Top Complex Files</h2>
              <Table rows={report.topComplex} />
            </section>

            <section className="card">
              <h2 className="sectionTitle">Largest Files</h2>
              <Table rows={report.largestFiles} />
            </section>
          </main>
        )}
      </div>
    </div>
  );
}

// Table component moved to its own file