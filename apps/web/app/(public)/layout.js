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
            <img src="/icon.png" alt="" width="34" height="34" className="lp-mark" />
            컴알림
          </Link>
          <nav className="lp-nav" aria-label="주요 메뉴">
            <Link href="/#how">이용 방법</Link>
            <Link href="/#schools">학교 찾기</Link>
            <Link href="/#privacy">개인정보</Link>
            <Link href="/#faq">도움말</Link>
          </nav>
          <div className="lp-top-actions">
            {/* 운영자 화면으로 바로 가기: 로그인돼 있으면 관리 화면, 아니면 로그인 화면이 열린다 */}
            <Link href="/admin" className="lp-login" prefetch={false}>
              로그인
            </Link>
            <a className="lp-btn lp-btn-grad lp-btn-sm" href={appHref}>앱 받기</a>
          </div>
        </div>
      </header>
      <main id="main" className="lp-main">{children}</main>
      <footer className="lp-foot">
        <div className="lp-wrap lp-foot-in">
          <div>
            <strong>컴알림</strong>
            <p>학교 홈페이지의 새 가정통신문을 학부모·학생 휴대폰으로 알려 드리는 무료 서비스</p>
          </div>
          <nav aria-label="아래 메뉴">
            <Link href="/privacy">개인정보 처리방침</Link>
            <Link href="/#faq">도움말</Link>
            <Link href="/admin">운영자</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
