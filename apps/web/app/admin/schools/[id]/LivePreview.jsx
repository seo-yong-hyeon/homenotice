"use client";
// 저장된 게시판을 지금 바로 읽어 본다(저장·알림 없음). 수집이 실패할 때 원인을 확인하는 용도.
import { useState, useTransition } from "react";
import { previewAction } from "../actions";

export default function LivePreview({ board }) {
  const [result, setResult] = useState(null);
  const [pending, start] = useTransition();
  const run = () =>
    start(async () => {
      setResult(null);
      const t = Date.now();
      const r = await previewAction({ platform: board.platform, config: board.config, excludeKeywords: board.exclude_keywords });
      setResult({ ...r, ms: Date.now() - t });
    });
  return (
    <div>
      <button type="button" className="btn btn-sm" onClick={run} disabled={pending}>
        {pending ? <><span className="spinner" aria-hidden /> 읽는 중</> : "지금 읽어 보기"}
      </button>
      {result && (
        <div style={{ marginTop: 10 }} role="status">
          {result.error ? (
            <div className="notice bad">
              <strong>읽기 실패: {result.error.message}</strong>
              {result.error.detail && <span className="small mono">{result.error.detail}</span>}
            </div>
          ) : (
            <div className="notice ok">
              <strong>정상 · {result.method === "rss" ? "RSS" : "목록 화면"}로 글 {result.total}개 ({(result.ms / 1000).toFixed(1)}초)</strong>
              <ul className="small" style={{ margin: "6px 0 0", paddingLeft: 18 }}>
                {result.posts.slice(0, 5).map((p) => (
                  <li key={p.externalId}>
                    {p.title} {!p.notify && <span className="badge warn">알림 제외</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
