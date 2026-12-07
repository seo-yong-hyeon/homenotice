// 운영자 확인. 화면(서버 컴포넌트)과 서버 액션 모두 맨 앞에서 requireAdmin() 을 부른다.
// 서버 액션은 누구나 직접 호출할 수 있는 주소이므로 화면에서 막는 것만으로는 부족하다.
import { redirect } from "next/navigation";
import { appMode, adminEmails } from "./config.js";
import { createAuthClient } from "./supabase/server.js";

/** @returns {Promise<{email:string, dev:boolean}|null>} 운영자가 아니면 null */
export async function getAdmin() {
  const mode = appMode();
  if (mode === "dev") return { email: "개발용 모드", dev: true };
  if (mode !== "supabase") return null;
  const supabase = await createAuthClient();
  const { data } = await supabase.auth.getUser();
  const email = data?.user?.email?.toLowerCase();
  if (!email) return null;
  const allowed = adminEmails();
  if (allowed.length && !allowed.includes(email)) return null;
  return { email, dev: false };
}

export async function requireAdmin() {
  if (appMode() === "misconfigured") redirect("/setup");
  const admin = await getAdmin();
  if (!admin) redirect("/login");
  return admin;
}
