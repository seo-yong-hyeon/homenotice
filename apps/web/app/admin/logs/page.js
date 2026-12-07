import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getStore } from "@/lib/store";
import { formatDateTime, METHOD_LABEL } from "@/lib/format";

export const metadata = { title: "수집 기록" };
export const dynamic = "force-dynamic";

export default async function LogsPage({ searchParams }) {
  await requireAdmin();
  const sp = await searchParams;
  const schoolId = typeof sp?.school === "string" ? sp.school : undefined;
  const onlyFailed = sp?.failed === "1";
  const store = getStore();
  const [logs, school] = await Promise.all([
    store.listCrawlLogs({ schoolId, onlyFailed, limit: 200 }),
    schoolId ? store.getSchool(schoolId) : null,
  ]);
  const qs = (o) => {
    const p = new URLSearchParams({ ...(schoolId ? { school: schoolId } : {}), ...(onlyFailed ? { failed: "1" } : {}), ...o });
    for (const [k, v] of [...p]) if (!v) p.delete(k);
    return p.size ? `/admin/logs?${p}` : "/admin/logs";
  };

  return (
    <>
      <div className="page-head" style={{ marginTop: 8 }}>
        <div>
          <h1>수집 기록</h1>
          <p>{school ? `${school.name}의 ` : "모든 학교의 "}게시판 확인 기록 (최근 200개)</p>
        </div>
      </div>
      <nav className="row" style={{ marginBottom: 14 }} aria-label="거르기">
        <Link href={qs({ failed: "" })} className={`btn btn-sm${!onlyFailed ? " btn-primary" : ""}`}>전체</Link>
        <Link href={qs({ failed: "1" })} className={`btn btn-sm${onlyFailed ? " btn-primary" : ""}`}>실패만</Link>
        {school && <Link href={onlyFailed ? "/admin/logs?failed=1" : "/admin/logs"} className="btn btn-sm btn-ghost">학교 거르기 해제 ✕</Link>}
      </nav>
      {logs.length === 0 ? (
        <div className="card"><p className="muted" style={{ margin: 0 }}>기록이 없어요. 수집은 Supabase 의 자동 수집 알람(003_cron.sql)을 켜면 시작돼요.</p></div>
      ) : (
        <div className="table-wrap">
          <table className="stack-sm">
            <thead>
              <tr><th>시각</th><th>학교 · 게시판</th><th>결과</th><th>내용</th></tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id}>
                  <td data-label="시각" style={{ whiteSpace: "nowrap" }}>{formatDateTime(l.started_at)}</td>
                  <td data-label="학교" className="cell-title">
                    {l.school_id ? <Link href={`/admin/schools/${l.school_id}`}>{l.school_name}</Link> : "-"}
                    <div className="small muted">{l.board_label}</div>
                  </td>
                  <td data-label="결과"><span className={`badge ${l.ok ? "ok" : "bad"}`}>{l.ok ? "성공" : "실패"}</span></td>
                  <td data-label="내용" className="small">
                    {l.ok ? `${METHOD_LABEL[l.method] || l.method || ""} · 글 ${l.found ?? "-"}개 · 새 글 ${l.new_posts ?? 0}개` : <span style={{ color: "var(--danger)" }}>{l.error}</span>}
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
