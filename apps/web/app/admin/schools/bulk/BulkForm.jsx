"use client";
// 학교 일괄 등록: 한 줄에 학교 하나(이름 또는 홈페이지 주소) → 차례로 확인 → 고른 학교 저장
// 학교 홈페이지에 부담을 주지 않도록 한 번에 한 학교씩 차례로 확인한다.
import { useState, useRef } from "react";
import Link from "next/link";
import { bulkCheckAction, bulkSaveAction } from "../actions";

const MAX = 30;
const LABEL = {
  waiting: ["대기", ""],
  checking: ["확인 중", "draft"],
  ready: ["저장 가능", "ok"],
  duplicate: ["이미 등록", "paused"],
  ambiguous: ["학교 여러 곳", "warn"],
  notfound: ["못 찾음", "bad"],
  noboard: ["게시판 못 찾음", "warn"],
  error: ["오류", "bad"],
  saving: ["저장 중", "draft"],
  saved: ["저장함", "active"],
};

export default function BulkForm({ neisKey }) {
  const [text, setText] = useState("");
  const [rows, setRows] = useState([]);
  const [running, setRunning] = useState(false);
  const stopRef = useRef(false);

  const update = (i, patch) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  async function check() {
    const lines = [...new Set(text.split("\n").map((s) => s.trim()).filter(Boolean))].slice(0, MAX);
    const init = lines.map((line) => ({ line, status: "waiting", checked: false }));
    setRows(init);
    setRunning(true);
    stopRef.current = false;
    for (let i = 0; i < init.length; i++) {
      if (stopRef.current) break;
      update(i, { status: "checking" });
      const r = await bulkCheckAction(init[i].line);
      update(i, { ...r, name: r.school?.name || "", checked: r.status === "ready" });
    }
    setRunning(false);
  }

  async function saveChecked() {
    setRunning(true);
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      if (!r.checked || r.status !== "ready" || !r.name.trim()) continue;
      update(i, { status: "saving" });
      const res = await bulkSaveAction({ school: { ...r.school, name: r.name }, board: { platform: r.board.platform, config: r.board.config, label: "가정통신문" } });
      update(i, res.error ? { status: "error", message: res.error.message, checked: false } : { status: "saved", savedId: res.id, checked: false });
    }
    setRunning(false);
  }

  const lineCount = text.split("\n").filter((s) => s.trim()).length;
  const toSave = rows.filter((r) => r.checked && r.status === "ready");
  const missingName = toSave.some((r) => !r.name.trim());

  return (
    <div className="stack">
      <section className="card">
        <div className="field">
          <label htmlFor="lines">학교 목록 (한 줄에 하나, 최대 {MAX}곳)</label>
          <textarea id="lines" rows={8} value={text} onChange={(e) => setText(e.target.value)} disabled={running}
            placeholder={"세연중학교\n황지고등학교\nhttp://bomoonms.djsch.kr"} />
          <span className="hint">
            학교 이름은 나이스에서 찾아 홈페이지 주소를 채워요. 이름이 같은 학교가 여러 곳이면 홈페이지 주소를 적어 주세요.
            {!neisKey && " (나이스 인증키가 없어 이름 검색은 5곳까지만 확인해요)"}
          </span>
        </div>
        <div className="row" style={{ marginTop: 12 }}>
          <button className="btn btn-primary" onClick={check} disabled={running || !lineCount}>
            {running && !rows.some((r) => r.status === "saving") ? <><span className="spinner" aria-hidden /> 확인 중</> : `${Math.min(lineCount, MAX)}곳 확인하기`}
          </button>
          {running && <button className="btn" onClick={() => (stopRef.current = true)}>멈추기</button>}
          {lineCount > MAX && <span className="hint">앞의 {MAX}곳만 확인해요.</span>}
        </div>
      </section>

      {rows.length > 0 && (
        <section className="card">
          <div className="card-head">
            <h2>확인 결과</h2>
            <span className="small muted">
              {rows.filter((r) => !["waiting", "checking"].includes(r.status)).length}/{rows.length} 확인
            </span>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th style={{ width: 40 }}><span className="skip">선택</span></th><th>입력</th><th>학교 이름</th><th>결과</th></tr>
              </thead>
              <tbody>
                {rows.map((r, i) => {
                  const [label, tone] = LABEL[r.status] || [r.status, ""];
                  return (
                    <tr key={r.line}>
                      <td>
                        <input type="checkbox" aria-label={`${r.line} 저장하기`} checked={!!r.checked} disabled={r.status !== "ready" || running}
                          onChange={(e) => update(i, { checked: e.target.checked })} style={{ width: 20, height: 20, accentColor: "var(--primary)" }} />
                      </td>
                      <td className="small">
                        {r.line}
                        {r.school?.homepage && r.school.homepage !== r.line && <div className="mono muted">{r.school.homepage}</div>}
                      </td>
                      <td>
                        {r.status === "ready" ? (
                          <input type="text" value={r.name} onChange={(e) => update(i, { name: e.target.value })} placeholder="학교 이름 입력" aria-label="학교 이름" style={{ minHeight: 38 }} />
                        ) : (
                          r.name || <span className="muted">-</span>
                        )}
                        {r.school?.region && <div className="small muted">{r.school.region}</div>}
                      </td>
                      <td>
                        <span className={`badge ${tone}`}>{r.status === "checking" || r.status === "saving" ? <span className="spinner" aria-hidden /> : null}{label}</span>
                        {r.message && <div className="small muted">{r.message}</div>}
                        {r.board?.url && r.status === "ready" && <a className="small" href={r.board.url} target="_blank" rel="noreferrer">게시판 열어 보기</a>}
                        {r.savedId && <Link className="small" href={`/admin/schools/${r.savedId}`}>학교 보기 →</Link>}
                        {r.duplicateId && <Link className="small" href={`/admin/schools/${r.duplicateId}`}> 등록된 학교 보기 →</Link>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="row" style={{ marginTop: 14 }}>
            <span className="hint">저장하면 모두 “시작 전” 상태예요. 미리보기를 자세히 보려면 <Link href="/admin/schools/new">한 곳씩 등록</Link>을 쓰세요.</span>
            <span className="spacer" />
            <button className="btn btn-primary" onClick={saveChecked} disabled={running || !toSave.length || missingName}>
              고른 {toSave.length}곳 저장
            </button>
          </div>
          {missingName && <p className="hint" style={{ textAlign: "right" }}>학교 이름이 빈 줄이 있어요. 이름을 채워 주세요.</p>}
        </section>
      )}
    </div>
  );
}
