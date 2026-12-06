"use client";
// 게시판 진단 버튼: 홈페이지 연결 → 글 목록 → 최신 글 상세 → 최근 글 날짜를 차례로 확인해 보여 준다.
import { useState, useTransition } from "react";
import { diagnoseAction } from "../actions";

const ICON = { ok: "✓", warn: "!", bad: "✕" };

export default function Diagnose({ schoolId, boardId }) {
  const [result, setResult] = useState(null);
  const [pending, start] = useTransition();
  const run = () =>
    start(async () => {
      setResult(null);
      setResult(await diagnoseAction(schoolId, boardId));
    });
  return (
    <div style={{ width: "100%" }}>
      <button type="button" className="btn btn-sm" onClick={run} disabled={pending}>
        {pending ? <><span className="spinner" aria-hidden /> 진단 중…</> : "게시판 진단"}
      </button>
      <span className="hint" style={{ marginLeft: 8 }}>지금 바로 읽어 보고 어디서 막히는지 알려 줘요(저장·알림 없음).</span>
      {result && (
        <div style={{ marginTop: 12 }} role="status" aria-live="polite">
          {result.error ? (
            <p className="notice bad">{result.error.message}</p>
          ) : (
            <div className={`notice ${result.ok ? (result.steps.some((s) => s.warn) ? "warn" : "ok") : "bad"}`}>
              <strong>{result.summary}</strong>
              <ol className="diag">
                {result.steps.map((s) => {
                  const tone = !s.ok ? "bad" : s.warn ? "warn" : "ok";
                  return (
                    <li key={s.name} className={tone}>
                      <span className="diag-icon" aria-label={tone === "ok" ? "정상" : tone === "warn" ? "확인 필요" : "실패"}>{ICON[tone]}</span>
                      <div>
                        <div><strong>{s.name}</strong> <span className="small muted">{(s.ms / 1000).toFixed(1)}초</span></div>
                        <div className="small">{s.message}</div>
                        {s.detail && <div className="small mono muted">{s.detail}</div>}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
