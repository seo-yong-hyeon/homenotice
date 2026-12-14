import Link from "next/link";
import { appLinks } from "@/lib/public-info";

// 공개 페이지(소개·개인정보 처리방침) 공통 틀: 위쪽 메뉴 + 아래 정보
export default function PublicLayout({ children }) {
  const { android, ios } = appLinks();
  const appHref = android || ios || "/#start";
  return (
    <div className="lp">
      <header className="lp-top">
        <div className="lp-wrap lp-top-in">
          <Link href="/" className="lp-brand">
            <span className="lp-mark" aria-hidden>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
              </svg>
            </span>
            가정통신문 알림
          </Link>
          <nav className="lp-nav" aria-label="주요 메뉴">
            <Link href="/#how">동작 방식</Link>
            <Link href="/#schools">학교</Link>
            <Link href="/#privacy">개인정보</Link>
            <Link href="/#faq">자주 묻는 질문</Link>
          </nav>
          <a className="lp-btn lp-btn-dark lp-btn-sm" href={appHref}>앱 받기</a>
        </div>
      </header>
      <main id="main" className="lp-main">{children}</main>
      <footer className="lp-foot">
        <div className="lp-wrap lp-foot-in">
          <div>
            <strong>가정통신문 알림</strong>
            <p>학교 홈페이지의 새 가정통신문을 학부모·학생 휴대폰으로 알려 드리는 무료 서비스</p>
          </div>
          <nav aria-label="아래 메뉴">
            <Link href="/privacy">개인정보 처리방침</Link>
            <Link href="/#faq">자주 묻는 질문</Link>
            <Link href="/admin">운영자</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
