import Link from "next/link";
import { notFound } from "next/navigation";
import { appLinks, isRecent, publicSchool } from "@/lib/public-info";
import { withoutCategory } from "@/lib/format";

// 앱이 없는 가족(아이폰·PC)도 볼 수 있는 학교별 가정통신문 목록. 10분마다 새로 읽는다.
export const revalidate = 600;

async function load(id) {
  try {
    return await publicSchool(id);
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }) {
  const { id } = await params;
  const data = await load(id);
  if (!data) return { title: "학교를 찾을 수 없어요" };
  return {
    title: `${data.school.name} 가정통신문`,
    description: `${data.school.name} 홈페이지에 올라온 최근 가정통신문을 모아 봤어요. 컴알림 앱을 설치하면 새 글을 알림으로 받아요.`,
  };
}

function fmtDate(d) {
  if (!d) return "";
  const [y, m, day] = String(d).slice(0, 10).split("-");
  return `${y}. ${Number(m)}. ${Number(day)}.`;
}

export default async function SchoolNotices({ params }) {
  const { id } = await params;
  const data = await load(id);
  if (!data) notFound();
  const { school, posts } = data;
  const { android } = appLinks();

  return (
    <div className="lp-wrap lp-board-page">
      <nav className="lp-crumb" aria-label="위치">
        <Link href="/#schools">학교 찾기</Link>
        <span aria-hidden>›</span>
        <span>{school.name}</span>
      </nav>

      <header className="lp-school-head">
        <div>
          <span className="lp-kicker">{school.region || "가정통신문"}</span>
          <h1>{school.name}</h1>
          <p>
            학교 홈페이지 가정통신문 게시판의 최근 글이에요. 제목을 누르면 학교 홈페이지 원문이 열려요.
          </p>
        </div>
        <div className="lp-school-actions">
          <a className="lp-btn lp-btn-grad" href={android || "/#start"}>
            새 글 알림 받기 <span className="lp-arrow" aria-hidden>→</span>
          </a>
          <a className="lp-btn lp-btn-soft" href={school.homepage} target="_blank" rel="noopener noreferrer">
            학교 홈페이지
          </a>
        </div>
      </header>

      {posts.length ? (
        <ol className="lp-posts">
          {posts.map((p) => (
            <li key={p.id} className="lp-post">
              <div className="lp-post-meta">
                {isRecent(p.posted_at) ? <span className="lp-post-new">새 글</span> : null}
                {p.category ? <span className="lp-post-cat">{p.category}</span> : null}
                <time dateTime={p.posted_at || undefined}>{fmtDate(p.posted_at)}</time>
              </div>
              <a className="lp-post-title" href={p.url} target="_blank" rel="noopener noreferrer">
                {withoutCategory(p.title)}
              </a>
              {p.attachments.length ? (
                <ul className="lp-post-files" aria-label="첨부파일">
                  {p.attachments.map((a, i) => (
                    <li key={`${a.url}-${i}`}>
                      <a href={a.url} target="_blank" rel="noopener noreferrer">📎 {a.name || "첨부파일"}</a>
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          ))}
        </ol>
      ) : (
        <p className="lp-muted lp-posts-empty">아직 모아 둔 글이 없어요. 새 글이 올라오면 여기에 보여요.</p>
      )}

      <aside className="lp-school-foot">
        <p>
          컴알림은 학교 홈페이지에 이미 공개된 제목과 링크만 보여 드려요. 첨부파일은 복사하지 않고 학교 홈페이지에서 바로 열려요.
        </p>
        <Link href={`/print/${school.id}`} className="lp-print-link">
          🖨 선생님용 설치 안내문 인쇄하기
        </Link>
      </aside>
    </div>
  );
}
