import Link from "next/link";

export default function Home() {
  return (
    <div className="container narrow">
      <section className="hero">
        <h1>새 가정통신문,<br />놓치지 않게 알려 드려요</h1>
        <p className="lead">
          학교 홈페이지 가정통신문 게시판에 새 글이 올라오면 학부모·학생 휴대폰으로 바로 알림을 보내 드립니다.
          회원가입도, 이름이나 전화번호 입력도 필요 없어요. 앱에서 우리 학교만 고르면 끝입니다.
        </p>
      </section>

      <div className="grid grid-2">
        <div className="card">
          <h2>이렇게 동작해요</h2>
          <ol className="prose" style={{ margin: 0 }}>
            <li>운영자가 학교 홈페이지의 가정통신문 게시판을 등록합니다.</li>
            <li>서버가 10분마다 게시판의 첫 페이지만 조용히 확인합니다.</li>
            <li>새 글이 보이면 그 학교를 고른 기기에 알림을 보냅니다.</li>
            <li>알림을 누르면 제목·작성일·첨부파일과 홈페이지 원문으로 이어집니다.</li>
          </ol>
        </div>
        <div className="card">
          <h2>개인정보를 받지 않아요</h2>
          <ul className="prose" style={{ margin: 0 }}>
            <li>로그인·회원가입이 없습니다.</li>
            <li>저장하는 것은 알림을 보낼 기기 주소(푸시 토큰), 고른 학교, (선택) 학부모/학생 구분뿐입니다.</li>
            <li>첨부파일은 복사하지 않고 학교 홈페이지 링크만 보여 드립니다.</li>
          </ul>
          <p style={{ marginTop: 12 }}><Link href="/privacy">개인정보 처리방침 자세히 보기 →</Link></p>
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h2>학교 홈페이지에 부담을 주지 않아요</h2>
        <p className="muted" style={{ margin: 0 }}>
          게시판마다 10분 이상 간격으로 첫 페이지만 읽고, 글 내용은 새 글일 때 한 번만 읽습니다.
          처음 등록할 때 이미 있던 글로는 알림을 보내지 않고, 최근 3일 안에 올라온 새 글만 알려 드립니다.
        </p>
      </div>
    </div>
  );
}
