import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { signOut } from "../login/actions";
import NavLinks from "@/components/NavLinks";

export const dynamic = "force-dynamic";
export const metadata = { title: { default: "운영자", template: "%s · 운영자" }, robots: { index: false } };

export default async function AdminLayout({ children }) {
  const admin = await requireAdmin();
  return (
    <>
      {admin.dev && (
        <div className="devbar">
          <div className="container">
            <strong>개발용 모드</strong> · Supabase 설정이 없어 로그인 없이 열려 있어요. 데이터는 apps/web/.dev-data/ 에만 저장돼요.
          </div>
        </div>
      )}
      <header className="topbar">
        <div className="container">
          <Link href="/admin" className="brand"><img src="/icon.png" alt="" width="28" height="28" className="brand-mark" />운영자</Link>
          <nav className="nav" aria-label="운영자 메뉴">
            <NavLinks />
            {!admin.dev && (
              <form action={signOut}>
                <button className="btn btn-ghost btn-sm" title={admin.email}>로그아웃</button>
              </form>
            )}
          </nav>
        </div>
      </header>
      <main id="main" className="container">{children}</main>
    </>
  );
}
