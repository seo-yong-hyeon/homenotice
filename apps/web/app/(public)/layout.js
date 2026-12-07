import Link from "next/link";

export default function PublicLayout({ children }) {
  return (
    <>
      <header className="topbar">
        <div className="container">
          <Link href="/" className="brand"><span className="brand-mark" aria-hidden>알</span>가정통신문 알림</Link>
          <nav className="nav" aria-label="주요 메뉴">
            <Link href="/">소개</Link>
            <Link href="/privacy">개인정보 처리방침</Link>
          </nav>
        </div>
      </header>
      <main id="main">{children}</main>
      <footer className="footer">
        <div className="container row">
          <span>가정통신문 알림</span>
          <span className="spacer" />
          <Link href="/privacy">개인정보 처리방침</Link>
          <Link href="/admin">운영자</Link>
        </div>
      </footer>
    </>
  );
}
