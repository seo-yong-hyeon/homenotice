"use client";
// 학교 등록: ① 학교 찾기 → ② 게시판 고르기 → ③ 미리보기 확인 후 저장
import { useState, useTransition, useMemo } from "react";
import Link from "next/link";
import { withoutCategory } from "@/lib/format";
import { searchSchoolsAction, findBoardsAction, previewAction, createSchoolAction } from "../actions";

const METHOD = { rss: "RSS", list: "목록 화면" };

function ErrorBox({ error }) {
  if (!error) return null;
  return (
    <div className="notice bad" role="alert">
      <strong>{error.message}</strong>
      {error.detail && <span className="small muted mono">{error.detail}</span>}
    </div>
  );
}

function Busy({ on, children }) {
  return on ? <><span className="spinner" aria-hidden /> {children}</> : null;
}

export default function RegisterForm({ neisKey }) {
  // ① 학교
  const [query, setQuery] = useState("");
  const [results, setResults] = useState(null);
  const [school, setSchool] = useState({ name: "", homepage: "", region: "", level: "", neis_office: "", neis_code: "" });
  // ② 게시판
  const [found, setFound] = useState(null);
  const [choiceKey, setChoiceKey] = useState("");
  const [directUrl, setDirectUrl] = useState("");
  // ③ 미리보기·저장
  const [preview, setPreview] = useState(null);
  const [label, setLabel] = useState("가정통신문");
  const [keywords, setKeywords] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(""); // search | detect | preview | save
  const [, startTransition] = useTransition();

  const choices = useMemo(() => {
    if (!found) return [];
    const seen = new Set();
    return [...(found.candidates || []), ...(found.boards || [])].filter((c) => {
      const k = keyOf(c);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }, [found]);
  const choice = choices.find((c) => keyOf(c) === choiceKey) || null;
  const step = preview && !preview.error ? 3 : found ? 2 : 1;

  function run(kind, fn) {
    setBusy(kind);
    setError(null);
    startTransition(async () => {
      try {
        await fn();
      } catch (e) {
        setError({ message: e?.message || String(e) });
      } finally {
        setBusy("");
      }
    });
  }

  function onSearch(e) {
    e.preventDefault();
    if (query.trim().length < 2) return setError({ message: "학교 이름을 두 글자 이상 입력해 주세요." });
    run("search", async () => {
      const r = await searchSchoolsAction(query);
      if (r.error) return setError(r.error);
      setResults(r);
    });
  }

  function pickSchool(s) {
    setSchool({
      name: s.name, homepage: s.homepage || "", region: s.region || "", level: s.level || "",
      neis_office: s.neis_office || "", neis_code: s.neis_code || "",
    });
    setResults(null);
    setFound(null);
    setPreview(null);
    if (s.homepage) detectBoards(s.homepage);
  }

  function detectBoards(input = school.homepage) {
    if (!String(input).trim()) return setError({ message: "홈페이지 주소를 입력해 주세요." });
    setFound(null);
    setPreview(null);
    setChoiceKey("");
    run("detect", async () => {
      const r = await findBoardsAction(input);
      if (r.error) return setError(r.error);
      setFound(r);
      const first = r.candidates?.[0];
      if (first) {
        setChoiceKey(keyOf(first));
        if (r.direct) setLabel("가정통신문");
        await loadPreview(first);
      }
    });
  }

  async function loadPreview(c, kw = keywords) {
    setPreview(null);
    setBusy("preview");
    const r = await previewAction({ platform: c.platform, config: c.config, excludeKeywords: kw });
    setPreview(r);
    if (r.error) setError(r.error);
  }

  function choose(c) {
    setChoiceKey(keyOf(c));
    if (c.label && c.label !== "(이름 없음)" && c.label !== "직접 입력한 게시판") setLabel(c.label);
    run("preview", () => loadPreview(c));
  }

  function submitDirectUrl(e) {
    e.preventDefault();
    run("detect", async () => {
      const r = await findBoardsAction(directUrl);
      if (r.error) return setError(r.error);
      if (!r.direct) {
        return setError({ message: "게시판 목록 주소로 알아보지 못했어요. 가정통신문 게시판의 목록 화면 주소를 그대로 복사해 넣어 주세요." });
      }
      const c = r.candidates[0];
      setFound((f) => ({ ...(f || r), candidates: [c, ...(f?.candidates || [])], boards: f?.boards || [] }));
      setChoiceKey(keyOf(c));
      await loadPreview(c);
    });
  }

  function save() {
    if (!choice) return setError({ message: "게시판을 골라 주세요." });
    run("save", async () => {
      const r = await createSchoolAction({ school, board: { platform: choice.platform, config: choice.config, label }, excludeKeywords: keywords });
      if (r?.error) setError({ ...r.error, duplicateId: r.duplicateId });
    });
  }

  const kwList = keywords.split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
  const excluded = (title) => kwList.some((k) => title.includes(k));

  return (
    <div className="stack">
      <ol className="steps" aria-label="등록 단계">
        <li className={step > 1 ? "done" : "current"}>학교 찾기</li>
        <li className={step > 2 ? "done" : step === 2 ? "current" : ""}>게시판 고르기</li>
        <li className={step === 3 ? "current" : ""}>확인하고 저장</li>
      </ol>

      {/* ① 학교 찾기 */}
      <section className="card" aria-labelledby="s1">
        <div className="card-head"><h2 id="s1">1. 학교 찾기</h2></div>
        <form onSubmit={onSearch} className="field">
          <label htmlFor="q">나이스(NEIS)에서 학교 이름으로 검색</label>
          <div className="input-row">
            <input id="q" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="예: 세연중" autoComplete="off" />
            <button className="btn" disabled={busy === "search"}>{busy === "search" ? <Busy on>검색 중</Busy> : "검색"}</button>
          </div>
          {!neisKey && <span className="hint">나이스 인증키(NEIS_API_KEY)가 없어 검색 결과가 5개까지만 나와요. 이름을 자세히 입력하세요.</span>}
        </form>

        {results && (
          <div style={{ marginTop: 12 }}>
            {results.schools.length === 0 ? (
              <p className="muted">검색 결과가 없어요. 아래에 학교 이름과 홈페이지 주소를 직접 넣어도 돼요.</p>
            ) : (
              <ul className="list" aria-label="검색 결과">
                {results.schools.map((s) => (
                  <li key={s.neis_code} className="row">
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <strong>{s.name}</strong> <span className="chip">{s.level}</span>
                      <div className="small muted ellipsis">{s.region} · {s.address || s.office_name}</div>
                      <div className="small mono ellipsis">{s.homepage || "홈페이지 주소 없음"}</div>
                    </div>
                    <button type="button" className="btn btn-sm btn-primary" onClick={() => pickSchool(s)}>이 학교</button>
                  </li>
                ))}
              </ul>
            )}
            {results.total > results.schools.length && (
              <p className="hint">전체 {results.total}곳 중 {results.schools.length}곳만 보여요. 이름을 더 자세히 입력해 보세요.</p>
            )}
          </div>
        )}

        <hr />
        <div className="grid grid-2">
          <div className="field">
            <label htmlFor="name">학교 이름</label>
            <input id="name" type="text" value={school.name} onChange={(e) => setSchool({ ...school, name: e.target.value })} placeholder="세연중학교" />
            {school.neis_code && <span className="hint">나이스 코드 {school.neis_code} · {school.region} · {school.level}</span>}
          </div>
          <div className="field">
            <label htmlFor="hp">홈페이지 주소</label>
            <div className="input-row">
              <input id="hp" type="url" inputMode="url" value={school.homepage} onChange={(e) => setSchool({ ...school, homepage: e.target.value })} placeholder="seyeon.gwe.ms.kr" />
              <button type="button" className="btn" onClick={() => detectBoards()} disabled={busy === "detect"}>
                {busy === "detect" ? <Busy on>찾는 중</Busy> : "게시판 찾기"}
              </button>
            </div>
            <span className="hint">학교 홈페이지 첫 화면 주소. 가정통신문 게시판 주소를 바로 넣어도 돼요.</span>
          </div>
        </div>
      </section>

      <ErrorBox error={error} />
      {error?.duplicateId && <p><Link href={`/admin/schools/${error.duplicateId}`}>등록된 학교 보러 가기 →</Link></p>}

      {/* ② 게시판 고르기 */}
      {(found || busy === "detect") && (
        <section className="card" aria-labelledby="s2" aria-busy={busy === "detect"}>
          <div className="card-head">
            <h2 id="s2">2. 가정통신문 게시판 고르기</h2>
            {found?.platformLabel && <span className="badge ok">{found.platformLabel}</span>}
          </div>
          {busy === "detect" && <p className="muted"><Busy on>학교 홈페이지를 읽고 있어요… (최대 30초)</Busy></p>}
          {found && !found.platform && (
            <div className="notice warn">
              <strong>아직 지원하지 않는 홈페이지 형식이에요.</strong>
              <span className="small">읽은 주소: <span className="mono">{found.finalUrl}</span>. 지원하는 시스템(학교통합누리집 등)의 게시판 주소라면 아래에 직접 넣어 보세요.</span>
            </div>
          )}
          {found?.platform && found.candidates.length === 0 && !found.direct && (
            <div className="notice warn">
              <strong>“가정통신” 이름의 메뉴를 찾지 못했어요.</strong>
              <span className="small">아래 메뉴 게시판 중에서 고르거나(예: 알림마당, 학부모 마당), 게시판 주소를 직접 넣어 주세요.</span>
            </div>
          )}
          {choices.length > 0 && (() => {
            const nRec = found.candidates?.length || 0;
            const rec = choices.slice(0, nRec);
            const rest = choices.slice(nRec);
            const item = (c, recommended) => {
              const k = keyOf(c);
              return (
                <label key={k} className={`choice${k === choiceKey ? " selected" : ""}`}>
                  <input type="radio" name="board" checked={k === choiceKey} onChange={() => choose(c)} />
                  <span style={{ minWidth: 0 }}>
                    <strong>{c.label}</strong> {recommended && <span className="badge ok">추천</span>}
                    {c.url && <span className="small mono muted ellipsis" style={{ display: "block" }}>{c.url}</span>}
                  </span>
                </label>
              );
            };
            const restSelected = rest.some((c) => keyOf(c) === choiceKey);
            return (
              <fieldset style={{ border: 0, padding: 0, margin: "8px 0 0" }}>
                <legend className="label" style={{ marginBottom: 8 }}>{nRec ? "추천 게시판" : "메뉴에 있는 게시판"}</legend>
                {rec.map((c) => item(c, true))}
                {rest.length > 0 &&
                  (nRec ? (
                    <details style={{ marginTop: 12 }} open={restSelected}>
                      <summary style={{ cursor: "pointer", fontWeight: 700 }}>다른 게시판에서 고르기 ({rest.length}개)</summary>
                      <div style={{ maxHeight: 360, overflowY: "auto", paddingRight: 4, marginTop: 8 }}>{rest.map((c) => item(c, false))}</div>
                    </details>
                  ) : (
                    <div style={{ maxHeight: 360, overflowY: "auto", paddingRight: 4 }}>{rest.map((c) => item(c, false))}</div>
                  ))}
              </fieldset>
            );
          })()}
          <details style={{ marginTop: 14 }} open={!!found && !found.candidates?.length}>
            <summary style={{ cursor: "pointer", fontWeight: 700 }}>게시판 주소 직접 입력</summary>
            <form onSubmit={submitDirectUrl} className="field" style={{ marginTop: 10 }}>
              <div className="input-row">
                <input type="url" value={directUrl} onChange={(e) => setDirectUrl(e.target.value)} placeholder="http://학교주소/boardCnts/list.do?boardID=...&m=...&s=..." />
                <button className="btn" disabled={!directUrl.trim()}>확인</button>
              </div>
              <span className="hint">학교 홈페이지에서 가정통신문 게시판을 열고, 주소창의 주소를 복사해 붙여 넣으세요.</span>
            </form>
          </details>
        </section>
      )}

      {/* ③ 미리보기 */}
      {(preview || busy === "preview") && (
        <section className="card" aria-labelledby="s3" aria-busy={busy === "preview"}>
          <div className="card-head">
            <h2 id="s3">3. 최근 글 미리보기</h2>
            {preview && !preview.error && <span className="muted small">{METHOD[preview.method] || preview.method}로 읽음 · 글 {preview.total}개</span>}
          </div>
          {busy === "preview" && <p className="muted"><Busy on>게시판 글을 읽고 있어요…</Busy></p>}
          {preview && !preview.error && (
            <>
              <p className="small muted" style={{ marginTop: -4 }}>앱에 이렇게 보이게 돼요. 학교 게시판과 같은 글인지 확인해 주세요.</p>
              <ul className="list">
                {preview.posts.map((p) => (
                  <li key={p.externalId}>
                    <div className="row" style={{ gap: 6 }}>
                      {p.pinned && <span className="chip">공지</span>}
                      {p.category && <span className="chip">{p.category}</span>}
                      <a href={p.url} target="_blank" rel="noreferrer" style={{ color: "var(--text)" }}>{withoutCategory(p.title)}</a>
                      {excluded(p.title) && <span className="badge warn">알림 제외</span>}
                    </div>
                    <div className="small muted">
                      {p.postedAt || (preview.detail?.externalId === p.externalId && preview.detail.postedAt) || "작성일은 저장할 때 확인"}
                      {preview.detail?.externalId === p.externalId && (
                        <> · 첨부 {preview.detail.attachments.length}개{preview.detail.attachments.slice(0, 3).map((a) => (
                          <span key={a.url}> · <a href={a.url} target="_blank" rel="noreferrer">{a.name}</a></span>
                        ))}</>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
              {preview.detailError && <p className="hint">맨 위 글의 상세를 읽지 못했어요: {preview.detailError}</p>}

              <hr />
              <div className="grid grid-2">
                <div className="field">
                  <label htmlFor="label">게시판 이름 (앱에 표시)</label>
                  <input id="label" type="text" value={label} onChange={(e) => setLabel(e.target.value)} maxLength={40} />
                </div>
                <div className="field">
                  <label htmlFor="kw">알림 제외 단어</label>
                  <input id="kw" type="text" value={keywords} onChange={(e) => setKeywords(e.target.value)} placeholder="예: 급식, 식단표" />
                  <span className="hint">제목에 이 단어가 있으면 알림만 보내지 않아요(목록에는 보임). 쉼표로 구분.</span>
                </div>
              </div>
              <div className="notice" style={{ marginTop: 16 }}>
                <strong>저장하면 “시작 전” 상태가 돼요.</strong>
                <span className="small">첫 수집 때는 지금 있는 글을 저장만 하고 알림은 보내지 않아요. 학교 상세 화면에서 “운영 시작”을 눌러야 앱에 보여요.</span>
              </div>
              <div className="row" style={{ marginTop: 16 }}>
                <span className="spacer" />
                <button type="button" className="btn btn-primary" onClick={save} disabled={busy === "save" || !school.name.trim() || !choice}>
                  {busy === "save" ? <Busy on>저장 중</Busy> : "학교 저장"}
                </button>
              </div>
              {!school.name.trim() && <p className="hint" style={{ textAlign: "right" }}>학교 이름을 입력해 주세요.</p>}
            </>
          )}
        </section>
      )}
    </div>
  );
}

function keyOf(c) {
  return `${c.platform}:${JSON.stringify(c.config)}`;
}
