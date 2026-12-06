import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getStore } from "@/lib/store";
import { timeAgo, formatDate, formatDateTime, STATUS_LABEL, withoutCategory } from "@/lib/format";

export const metadata = { title: "학교 목록" };
export const dynamic = "force-dynamic";

const FAIL_WARN = 3; // 연속 실패가 이만큼이면 빨간색

export default async function AdminHome({ searchParams }) {
  await requireAdmin();
  const sp = await searchParams;
  const store = getStore();
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const [schools, day] = await Promise.all([store.listSchools(), store.stats({ since })]);
  const filter = ["active", "draft", "paused", "failing"].includes(sp?.f) ? sp.f : "all";
  const count = (fn) => schools.filter(fn).length;
  const isFailing = (s) => s.fail_count >= FAIL_WARN;
  const shown = schools.filter((s) => filter === "all" || (filter === "failing" ? isFailing(s) : s.status === filter));

  const tabs = [
    ["all", "전체", schools.length],
    ["active", "운영 중", count((s) => s.status === "active")],
    ["draft", "시작 전", count((s) => s.status === "draft")],
    ["paused", "중지", count((s) => s.status === "paused")],
    ["failing", "확인 필요", count(isFailing)],
  ];

  return (
    <>
      <div className="page-head" style={{ marginTop: 8 }}>
        <div>
          <h1>학교 목록</h1>
          <p>등록한 학교와 게시판 수집 상태를 한눈에 봐요.</p>
        </div>
        <div className="row">
          <Link href="/admin/schools/bulk" className="btn">여러 학교 한 번에</Link>
          <Link href="/admin/schools/new" className="btn btn-primary">+ 학교 등록</Link>
        </div>
      </div>

      {sp?.deleted && <p className="notice ok" role="status">학교를 삭제했어요.</p>}

      {schools.length > 0 && (
        <>
          {/* 한눈에 보기: "지금 손봐야 할 것"을 맨 앞에. 색만으로 구분하지 않고 글자로도 상태를 적는다. */}
          <section className="grid grid-4" aria-label="요약" style={{ marginBottom: 16 }}>
            <Stat label="운영 중인 학교" value={count((s) => s.status === "active")} sub={`전체 ${schools.length}곳`} />
            <Stat
              label="확인 필요"
              value={count(isFailing)}
              sub={count(isFailing) ? `연속 ${FAIL_WARN}회 이상 실패` : "모두 정상"}
              tone={count(isFailing) ? "bad" : "ok"}
              href={count(isFailing) ? "/admin?f=failing" : undefined}
            />
            <Stat label="최근 24시간 새 글" value={day.newPosts} sub="모든 학교 합계" />
            <Stat
              label="최근 24시간 수집"
              value={day.checks ? `${Math.round(((day.checks - day.failures) / day.checks) * 100)}%` : "-"}
              sub={day.checks ? `${day.checks}번 중 실패 ${day.failures}번` : "아직 수집 기록 없음"}
              tone={day.failures ? "warn" : undefined}
              href="/admin/logs"
            />
          </section>

          {schools.filter(isFailing).length > 0 && filter !== "failing" && (
            <div className="notice bad" role="status" style={{ marginBottom: 16 }}>
              <strong>게시판을 읽지 못하는 학교가 있어요</strong>
              <ul className="small" style={{ margin: "4px 0 0", paddingLeft: 18 }}>
                {schools.filter(isFailing).slice(0, 5).map((s) => (
                  <li key={s.id}>
                    <Link href={`/admin/schools/${s.id}`}>{s.name}</Link> — 연속 {s.fail_count}회 실패{s.last_error ? `: ${s.last_error}` : ""}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}

      <nav className="row" aria-label="상태로 거르기" style={{ marginBottom: 14 }}>
        {tabs.map(([key, label, n]) => (
          <Link
            key={key}
            href={key === "all" ? "/admin" : `/admin?f=${key}`}
            className={`btn btn-sm${filter === key ? " btn-primary" : ""}`}
            aria-current={filter === key ? "page" : undefined}
          >
            {label} <span style={{ opacity: 0.8 }}>{n}</span>
          </Link>
        ))}
      </nav>

      {schools.length === 0 ? (
        <div className="card" style={{ textAlign: "center", padding: "48px 20px" }}>
          <h2>아직 등록한 학교가 없어요</h2>
          <p className="muted">학교 홈페이지 주소만 있으면 가정통신문 게시판을 자동으로 찾아 드려요.</p>
          <Link href="/admin/schools/new" className="btn btn-primary">첫 학교 등록하기</Link>
        </div>
      ) : shown.length === 0 ? (
        <p className="muted">이 조건에 맞는 학교가 없어요.</p>
      ) : (
        <div className="table-wrap">
          <table className="stack-sm">
            <thead>
              <tr>
                <th>학교</th>
                <th>상태</th>
                <th>마지막 확인</th>
                <th>연속 실패</th>
                <th className="hide-sm">최근 글</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((s) => (
                <tr key={s.id}>
                  <td style={{ minWidth: 160 }} className="cell-title">
                    <Link href={`/admin/schools/${s.id}`} className="rowlink">{s.name}</Link>
                    <div className="small muted">{[s.region, s.boards.map((b) => b.label).join(", ") || "게시판 없음"].filter(Boolean).join(" · ")}</div>
                  </td>
                  <td data-label="상태"><span className={`badge ${s.status}`}>{STATUS_LABEL[s.status] || s.status}</span></td>
                  <td data-label="마지막 확인" title={s.last_checked_at ? formatDateTime(s.last_checked_at) : undefined} style={{ whiteSpace: "nowrap" }}>
                    {timeAgo(s.last_checked_at)}
                  </td>
                  <td data-label="연속 실패">
                    {s.fail_count > 0 ? (
                      <span className={`badge ${s.fail_count >= FAIL_WARN ? "bad" : "warn"}`} title={s.last_error || undefined}>{s.fail_count}회</span>
                    ) : (
                      <span className="muted">없음</span>
                    )}
                  </td>
                  <td className="hide-sm" data-label="최근 글" style={{ maxWidth: 360 }}>
                    {s.latest_post ? (
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <a href={s.latest_post.url} target="_blank" rel="noreferrer" className="ellipsis" style={{ display: "block", color: "var(--text)" }}>
                          {s.latest_post.category && <span className="chip">{s.latest_post.category}</span>}
                          {withoutCategory(s.latest_post.title)}
                        </a>
                        <span className="small muted">{formatDate(s.latest_post.posted_at || s.latest_post.first_seen_at)} · 글 {s.post_count}개</span>
                      </div>
                    ) : (
                      <span className="muted small">아직 수집 전</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function Stat({ label, value, sub, tone, href }) {
  const body = (
    <>
      <div className="label">{label}</div>
      <div className="value">{value}</div>
      {sub && <div className="small muted">{sub}</div>}
    </>
  );
  const cls = `stat${tone ? ` ${tone}` : ""}${href ? " stat-link" : ""}`;
  return href ? <Link href={href} className={cls}>{body}</Link> : <div className={cls}>{body}</div>;
}
