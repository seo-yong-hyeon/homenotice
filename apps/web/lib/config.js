// 환경변수로 어떤 모드로 돌지 정한다.
//   supabase 모드 : Supabase 주소·키가 모두 있을 때. 운영자 로그인 필요, 데이터는 Supabase 에 저장.
//   개발용 모드    : Supabase 설정이 없을 때. 로그인 없이 화면을 확인하고, 데이터는 .dev-data/ 파일에 저장.
//                   실수로 인터넷에 개발용 모드가 열리지 않도록 배포(production)에서는 ALLOW_DEV_MODE=1 일 때만 켠다.

export function env(name) {
  const v = process.env[name];
  return v && v.trim() ? v.trim() : null;
}

export function supabaseConfig() {
  const url = env("NEXT_PUBLIC_SUPABASE_URL");
  const anonKey = env("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  const serviceKey = env("SUPABASE_SERVICE_ROLE_KEY");
  return url && anonKey && serviceKey ? { url, anonKey, serviceKey } : null;
}

/** @returns {'supabase'|'dev'|'misconfigured'} */
export function appMode() {
  if (supabaseConfig()) return "supabase";
  if (process.env.NODE_ENV !== "production" || env("ALLOW_DEV_MODE") === "1") return "dev";
  return "misconfigured";
}

/** 운영자로 인정할 이메일 목록(소문자). 비어 있으면 로그인한 사용자 모두 허용 */
export function adminEmails() {
  return (env("ADMIN_EMAILS") || "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}
