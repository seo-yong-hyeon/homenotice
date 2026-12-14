import Link from "next/link";
import { redirect } from "next/navigation";
import { appMode } from "@/lib/config";
import { getAdmin } from "@/lib/auth";
import LoginForm from "./LoginForm";

export const metadata = { title: "운영자 로그인" };
export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const mode = appMode();
  if (mode === "misconfigured") redirect("/setup");
  if (await getAdmin()) redirect("/admin");
  return (
    <main id="main" className="container" style={{ maxWidth: 420, paddingTop: 64 }}>
      <Link href="/" className="brand" style={{ marginBottom: 24 }}><img src="/icon.png" alt="" width="28" height="28" className="brand-mark" />컴알림</Link>
      <div className="card">
        <h1 style={{ fontSize: "1.4rem" }}>운영자 로그인</h1>
        <p className="muted small">학교를 등록하고 관리하는 운영자만 들어갈 수 있어요. 학부모·학생은 앱을 이용해 주세요.</p>
        <LoginForm />
      </div>
    </main>
  );
}
