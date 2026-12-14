import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getStore } from "@/lib/store";
import { formatDateTime } from "@/lib/format";
import { deleteRequestAction, setRequestStatusAction } from "./actions";

export const metadata = { title: "학교 추가 신청" };
export const dynamic = "force-dynamic";

const LABEL = { new: "새 신청", done: "등록함", rejected: "보류" };
const BADGE = { new: "draft", done: "ok", rejected: "warn" };

export default async function RequestsPage() {
  await requireAdmin();
  let list = [];
  let error = null;
  try {
    list = await getStore().listSchoolRequests({ limit: 300 });
  } catch (e) {
    error = e.message;
  }
  const fresh = list.filter((r) => r.status === "new").length;

  return (
    <>
      <div className="page-head" style={{ marginTop: 8 }}>
        <div>
          <h1>학교 추가 신청</h1>
          <p>소개 페이지에서 받은 신청이에요. 새 신청 {fresh}건 · 전체 {list.length}건</p>
        </div>
        <Link href="/admin/schools/new" className="btn btn-primary">+ 학교 등록</Link>
      </div>

      {error ? (
        <div className="card">
          <p><strong>신청 목록을 읽지 못했어요.</strong></p>
          <p className="small muted">
            Supabase SQL Editor 에서 <code>supabase/migrations/005_school_requests.sql</code> 을 실행했는지 확인해 주세요. ({error})
          </p>
        </div>
      ) : list.length === 0 ? (
        <p className="muted">아직 신청이 없어요.</p>
      ) : (
        <div className="table-wrap">
          <table className="stack-sm">
            <thead>
              <tr>
                <th>학교</th>
                <th>상태</th>
                <th>받은 때</th>
                <th>처리</th>
              </tr>
            </thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.id}>
                  <td className="cell-title" style={{ minWidth: 180 }}>
                    <strong>{r.school_name}</strong>
                    <div className="small muted">{[r.region, r.note].filter(Boolean).join(" · ") || "지역·한마디 없음"}</div>
                  </td>
                  <td data-label="상태"><span className={`badge ${BADGE[r.status] || ""}`}>{LABEL[r.status] || r.status}</span></td>
                  <td data-label="받은 때" style={{ whiteSpace: "nowrap" }}>{formatDateTime(r.created_at)}</td>
                  <td data-label="처리">
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {r.status !== "done" && (
                        <form action={setRequestStatusAction}>
                          <input type="hidden" name="id" value={r.id} />
                          <input type="hidden" name="status" value="done" />
                          <button className="btn btn-sm">등록함</button>
                        </form>
                      )}
                      {r.status === "new" && (
                        <form action={setRequestStatusAction}>
                          <input type="hidden" name="id" value={r.id} />
                          <input type="hidden" name="status" value="rejected" />
                          <button className="btn btn-sm btn-ghost">보류</button>
                        </form>
                      )}
                      {r.status !== "new" && (
                        <form action={setRequestStatusAction}>
                          <input type="hidden" name="id" value={r.id} />
                          <input type="hidden" name="status" value="new" />
                          <button className="btn btn-sm btn-ghost">되돌리기</button>
                        </form>
                      )}
                      <form action={deleteRequestAction}>
                        <input type="hidden" name="id" value={r.id} />
                        <button className="btn btn-sm btn-ghost">지우기</button>
                      </form>
                    </div>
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
