import Link from "next/link";
import { notFound } from "next/navigation";
import { appLinks, publicNotice } from "@/lib/public-info";

// 학교 공지 한 건 (운영자 화면에서 직접 쓴 공지). 앱의 "공지 내용 보기"가 이 페이지를 연다.
// 숨기면 1분 안에 사라지도록 짧게 새로 읽는다.
export const revalidate = 60;

async function load(id) {
  try {
    return await publicNotice(id);
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }) {
  const { id } = await params;
  const n = await load(id);
  if (!n) return { title: "공지를 찾을 수 없어요" };
  return { title: `${n.title} - ${n.school.name} 공지`, description: n.body.slice(0, 120) };
}

function fmtDate(d) {
  if (!d) return "";
  const [y, m, day] = String(d).slice(0, 10).split("-");
  return `${y}. ${Number(m)}. ${Number(day)}.`;
}

export default async function NoticePage({ params }) {
  const { id } = await params;
  const n = await load(id);
  if (!n) notFound();
  const { android } = appLinks();

  return (
    <div className="lp-wrap lp-board-page">
      <nav className="lp-crumb" aria-label="위치">
        <Link href={`/s/${n.school.id}`}>{n.school.name}</Link>
        <span aria-hidden>›</span>
        <span>공지</span>
      </nav>

      <article className="lp-notice">
        <div className="lp-post-meta">
          <span className="lp-post-cat">공지</span>
          <time dateTime={n.posted_at || undefined}>{fmtDate(n.posted_at)}</time>
        </div>
        <h1>{n.title}</h1>
        <div className="lp-notice-body">{n.body}</div>
      </article>

      <aside className="lp-school-foot">
        <p>{n.school.name}에서 컴알림으로 보낸 공지예요. 앱을 설치하면 새 공지와 가정통신문을 알림으로 받아요.</p>
        <a className="lp-btn lp-btn-soft" href={android || "/#start"}>
          알림 받기
        </a>
      </aside>
    </div>
  );
}
