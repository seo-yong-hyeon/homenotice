// 배포 환경에서 Supabase 설정이 빠졌을 때 보여 주는 안내 (운영자 화면이 로그인 없이 열리는 것을 막는다)
export const metadata = { title: "설정 필요" };

export default function SetupPage() {
  return (
    <main id="main" className="container narrow" style={{ paddingTop: 64 }}>
      <div className="card">
        <h1>서버 설정이 필요해요</h1>
        <p>운영자 화면을 쓰려면 Supabase 환경변수를 넣어야 해요. 안전을 위해 설정이 없을 때는 운영자 화면을 열지 않습니다.</p>
        <ul>
          <li className="mono">NEXT_PUBLIC_SUPABASE_URL</li>
          <li className="mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</li>
          <li className="mono">SUPABASE_SERVICE_ROLE_KEY</li>
        </ul>
        <p className="muted small">자세한 내용은 apps/web/.env.example 을 참고하세요.</p>
      </div>
    </main>
  );
}
