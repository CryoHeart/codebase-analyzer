import React from "react";

type FileReport = {
  file: string;
  lines: number;
  functions: number;
  branches: number;
  complexityScore: number;
};

export default function Table({ rows }: { rows: FileReport[] }) {
  return (
    <div className="tableWrap">
      <table>
        <thead>
          <tr>
            <th>File</th>
            <th>Lines</th>
            <th>Fns</th>
            <th>Branches</th>
            <th>Score</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.file}>
              <td className="file">{r.file}</td>
              <td>{r.lines}</td>
              <td>{r.functions}</td>
              <td>{r.branches}</td>
              <td>{r.complexityScore}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
