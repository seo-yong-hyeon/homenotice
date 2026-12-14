import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getStore } from "@/lib/store";
import { boardLink, platformLabel } from "@/lib/boards";
import { timeAgo, formatDate, formatDateTime, STATUS_LABEL, METHOD_LABEL, withoutCategory } from "@/lib/format";
import { setStatusAction, deleteSchoolAction, devCrawlAction, setNoticeHiddenAction } from "../actions";
import { explainNoticeError } from "@/lib/notice";
import BoardSettings from "./BoardSettings";
import Diagnose from "./Diagnose";
import NoticeForm from "./NoticeForm";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function generateMetadata({ params }) {
  const { id } = await params;
  const s = await getStore().getSchool(id).catch(() => null);
  return { title: s?.name || "학교" };
}

const NEXT_STATUS = {
  draft: [{ status: "active", label: "운영 시작", primary: true, hint: "앱의 학교 목록에 보이고 알림이 나가기 시작해요." }],
  active: [{ status: "paused", label: "운영 중지", hint: "앱에서 숨기고 수집·알림을 멈춰요. 구독 정보는 남아요." }],
  paused: [{ status: "active", label: "다시 운영", primary: true, hint: "앱에 다시 보이고 수집을 다시 시작해요." }],
};

export default async function SchoolPage({ params, searchParams }) {
  const admin = await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;
  const store = getStore();
  const school = await store.getSchool(id);
  if (!school) notFound();
  const [posts, logs, notices] = await Promise.all([
    store.listPosts({ schoolId: id, limit: 20 }),
    store.listCrawlLogs({ schoolId: id, limit: 10 }),
    // 006 을 아직 실행하지 않았으면 공지 칸에 안내만 보이고 화면은 그대로 열린다
    store.listNotices({ schoolId: id, limit: 10 }).catch((e) => ({ error: explainNoticeError(e) })),
  ]);

  return (
    <>
      <p style={{ margin: "8px 0 4px" }}><Link href="/admin">← 학교 목록</Link></p>
      <div className="page-head">
        <div>
          <h1 className="row" style={{ gap: 10 }}>
            {school.name} <span className={`badge ${school.status}`}>{STATUS_LABEL[school.status]}</span>
          </h1>
          <p>
            {[school.region, school.level, school.neis_code && `나이스 ${school.neis_code}`].filter(Boolean).join(" · ")}
            {" · "}
            <a href={school.homepage} target="_blank" rel="noreferrer">{school.homepage}</a>
          </p>
        </div>
        {school.status === "active" && (
          <div className="row" style={{ gap: 8 }}>
            <Link href={`/s/${school.id}`} className="btn btn-sm" target="_blank">웹 목록 보기</Link>
            <Link href={`/print/${school.id}`} className="btn btn-sm" target="_blank">안내문 인쇄</Link>
          </div>
        )}
      </div>

      {sp?.created && (
        <div className="notice ok" role="status" style={{ marginBottom: 16 }}>
          <strong>학교를 저장했어요 (시작 전 상태).</strong>
          <span className="small">게시판 설정을 확인한 뒤 “운영 시작”을 누르면 앱에 보여요. 첫 수집 때는 기존 글을 저장만 하고 알림은 보내지 않아요.</span>
        </div>
      )}

      <section className="card" aria-labelledby="st">
        <div className="card-head"><h2 id="st">운영 상태</h2></div>
        <div className="row" style={{ alignItems: "flex-start" }}>
          {(NEXT_STATUS[school.status] || []).map((n) => (
            <form key={n.status} action={setStatusAction} className="row">
              <input type="hidden" name="id" value={school.id} />
              <input type="hidden" name="status" value={n.status} />
              <button className={`btn${n.primary ? " btn-primary" : ""}`}>{n.label}</button>
              <span className="small muted">{n.hint}</span>
            </form>
          ))}
        </div>
        {school.status === "draft" && school.boards.every((b) => !b.last_success_at) && (
          <p className="hint" style={{ marginTop: 10 }}>아직 한 번도 수집하지 않았어요. 아래 “게시판 진단”으로 게시판이 잘 읽히는지 먼저 확인해 보세요.</p>
        )}
      </section>

      <section className="card" aria-labelledby="nt">
        <div className="card-head">
          <h2 id="nt">학교 공지 보내기</h2>
          <span className="small muted">개인정보 없이, 이 학교 구독자 모두에게</span>
        </div>
        {school.status === "active" ? (
          <NoticeForm schoolId={school.id} schoolName={school.name} />
        ) : (
          <p className="muted small">운영 중인 학교만 공지를 보낼 수 있어요. 위에서 “운영 시작”을 누르면 쓸 수 있어요.</p>
        )}
        {notices?.error ? (
          <p className="notice warn" style={{ marginTop: 14 }}>{notices.error}</p>
        ) : notices.length ? (
          <>
            <h3 style={{ margin: "18px 0 6px", fontSize: 15 }}>보낸 공지</h3>
            <ul className="list">
              {notices.map((n) => (
                <li key={n.id} className="row" style={{ alignItems: "flex-start", justifyContent: "space-between" }}>
                  <div style={{ minWidth: 0 }}>
                    <div className="row" style={{ gap: 6 }}>
                      {n.hidden && <span className="badge paused">숨김</span>}
                      <a href={n.url} target="_blank" rel="noreferrer" style={{ color: "var(--text)" }}>{n.title}</a>
                    </div>
                    <div className="small muted">
                      {formatDateTime(n.first_seen_at)}
                      {n.notified_at ? ` · 알림 보냄 ${timeAgo(n.notified_at)}` : n.push_pending ? " · 알림 다시 보낼 예정" : " · 알림 안 감"}
                    </div>
                  </div>
                  <form action={setNoticeHiddenAction}>
                    <input type="hidden" name="schoolId" value={school.id} />
                    <input type="hidden" name="id" value={n.id} />
                    <input type="hidden" name="hidden" value={n.hidden ? "0" : "1"} />
                    <button className="btn btn-sm" title={n.hidden ? "앱 목록과 웹에 다시 보여요" : "앱 목록과 웹에서 숨겨요. 이미 간 알림은 되돌릴 수 없어요"}>
                      {n.hidden ? "다시 보이기" : "숨기기"}
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </section>

      {school.boards.map((b) => {
        const link = boardLink(b.platform, b.config);
        const failing = b.fail_count > 0;
        return (
          <section key={b.id} className="card" aria-label={`게시판 ${b.label}`}>
            <div className="card-head">
              <h2>{b.label}</h2>
              <div className="row">
                <span className="chip">{platformLabel(b.platform)}</span>
                {!b.enabled && <span className="badge paused">수집 꺼짐</span>}
                {failing ? <span className="badge bad">연속 실패 {b.fail_count}회</span> : b.last_success_at && <span className="badge ok">정상</span>}
              </div>
            </div>
            <div className="grid grid-4" style={{ marginBottom: 14 }}>
              <Info label="마지막 확인" value={timeAgo(b.last_checked_at)} title={b.last_checked_at && formatDateTime(b.last_checked_at)} />
              <Info label="마지막 성공" value={timeAgo(b.last_success_at)} title={b.last_success_at && formatDateTime(b.last_success_at)} />
              <Info label="읽는 방법" value={METHOD_LABEL[b.last_method] || "-"} />
              <Info label="첫 수집(기존 글 저장)" value={b.baseline_done ? "완료" : "아직"} />
            </div>
            {failing && b.last_error && (
              <div className="notice bad" style={{ marginBottom: 14 }}>
                <strong>마지막 오류</strong>
                <span className="small">{b.last_error}</span>
              </div>
            )}
            {link && (
              <p className="small" style={{ marginTop: 0 }}>
                게시판 주소: <a href={link} target="_blank" rel="noreferrer" className="mono">{link}</a>
              </p>
            )}
            <div className="row" style={{ marginBottom: 16 }}>
              <Diagnose schoolId={school.id} boardId={b.id} />
              {admin.dev && (
                <form action={devCrawlAction}>
                  <input type="hidden" name="schoolId" value={school.id} />
                  <input type="hidden" name="boardId" value={b.id} />
                  <button className="btn btn-sm" title="개발용 모드 전용: 글을 저장하지만 알림은 보내지 않아요">수집 시험 (개발용)</button>
                </form>
              )}
            </div>
            <details>
              <summary style={{ cursor: "pointer", fontWeight: 700 }}>게시판 설정</summary>
              <div style={{ marginTop: 12 }}>
                <BoardSettings schoolId={school.id} board={b} />
              </div>
            </details>
          </section>
        );
      })}
      {school.boards.length === 0 && <p className="notice warn">게시판이 없어요. 학교를 지우고 다시 등록해 주세요.</p>}

      <div className="grid grid-2" style={{ marginTop: 16 }}>
        <section className="card" aria-labelledby="pp">
          <div className="card-head"><h2 id="pp">최근 글</h2><span className="small muted">{posts.length}개</span></div>
          {posts.length === 0 ? (
            <p className="muted small">아직 수집한 글이 없어요.</p>
          ) : (
            <ul className="list">
              {posts.map((p) => (
                <li key={p.id}>
                  <div className="row" style={{ gap: 6 }}>
                    {p.category && <span className="chip">{p.category}</span>}
                    <a href={p.url} target="_blank" rel="noreferrer" style={{ color: "var(--text)" }}>{withoutCategory(p.title)}</a>
                  </div>
                  <div className="small muted">
                    {p.posted_at ? formatDate(p.posted_at) : `발견 ${formatDate(p.first_seen_at)}`}
                    {!p.notify && " · 알림 제외"}
                    {p.notified_at && ` · 알림 보냄 ${timeAgo(p.notified_at)}`}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="card" aria-labelledby="lg">
          <div className="card-head">
            <h2 id="lg">수집 기록</h2>
            <Link href={`/admin/logs?school=${school.id}`} className="small">전체 보기</Link>
          </div>
          {logs.length === 0 ? (
            <p className="muted small">아직 기록이 없어요.</p>
          ) : (
            <ul className="list">
              {logs.map((l) => (
                <li key={l.id} className="row" style={{ alignItems: "flex-start" }}>
                  <span className={`badge ${l.ok ? "ok" : "bad"}`}>{l.ok ? "성공" : "실패"}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="small">{formatDateTime(l.started_at)}</div>
                    <div className="small muted">
                      {l.ok ? `${METHOD_LABEL[l.method] || l.method || ""} · 글 ${l.found ?? "-"}개 · 새 글 ${l.new_posts ?? 0}개` : l.error}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="card" aria-labelledby="del" style={{ marginTop: 16 }}>
        <details>
          <summary style={{ cursor: "pointer", fontWeight: 700, color: "var(--danger)" }} id="del">학교 삭제</summary>
          <form action={deleteSchoolAction} className="stack" style={{ marginTop: 12 }}>
            <p className="small" style={{ margin: 0 }}>게시판·수집한 글·구독 정보가 모두 지워지고 되돌릴 수 없어요. 잠시 멈추려면 “운영 중지”를 쓰세요.</p>
            <input type="hidden" name="id" value={school.id} />
            <div className="field">
              <label htmlFor="confirm">확인을 위해 학교 이름 “{school.name}”을 입력하세요</label>
              <input id="confirm" name="confirm" type="text" autoComplete="off" />
            </div>
            {sp?.deleteError && <p className="notice bad" role="alert">학교 이름이 맞지 않아 삭제하지 않았어요.</p>}
            <div><button className="btn btn-danger">삭제</button></div>
          </form>
        </details>
      </section>
    </>
  );
}

function Info({ label, value, title }) {
  return (
    <div title={title || undefined}>
      <div className="small muted">{label}</div>
      <div style={{ fontWeight: 700 }}>{value}</div>
    </div>
  );
}
