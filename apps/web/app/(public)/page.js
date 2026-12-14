import Link from "next/link";
import { activeSchools, appLinks, groupByRegion, UPDATES } from "@/lib/public-info";

// 학교 목록은 10분마다 새로 읽는다(방문할 때마다 데이터베이스를 읽지 않게).
export const revalidate = 600;

const DAY = [
  {
    time: "09:20",
    title: "학교가 홈페이지에\n가정통신문을 올려요",
    body: "선생님이 평소처럼 학교 홈페이지 게시판에 글을 올립니다. 학교가 따로 할 일은 없어요.",
    tag: "학교 홈페이지 그대로",
  },
  {
    time: "09:30",
    title: "10분 안팎으로\n휴대폰에 알림이 와요",
    body: "서버가 게시판 첫 페이지를 조용히 확인하다가 새 글을 찾으면, 그 학교를 고른 휴대폰에만 알림을 보냅니다.",
    tag: "새 글만 · 최근 3일 이내",
  },
  {
    time: "12:30",
    title: "점심시간에\n첨부파일까지 확인",
    body: "알림을 누르면 제목·작성일·첨부파일이 바로 보여요. 한글(hwp) 파일이 안 열리면 무료 뷰어 앱도 안내해 드려요.",
    tag: "첨부는 학교 홈페이지 링크",
  },
  {
    time: "19:30",
    title: "저녁엔 가족에게\n한 번에 전달",
    body: "‘가족에게 보내기’를 누르면 카카오톡·문자로 제목과 원문 주소를 보낼 수 있어요. 앱이 없는 가족도 바로 봅니다.",
    tag: "제출 마감, 이제 안 놓쳐요",
  },
];

const PRIVACY = [
  { title: "가입·로그인이 없어요", body: "이름, 전화번호, 이메일, 학년·반을 묻지 않습니다. 앱을 열고 학교만 고르면 끝이에요." },
  { title: "저장하는 건 세 가지뿐", body: "알림을 보낼 기기 주소(푸시 토큰), 고른 학교, 그리고 고르면 학부모/학생 구분. 그 밖에는 받지 않아요." },
  { title: "첨부파일은 복사하지 않아요", body: "가정통신문 파일은 서버에 옮기지 않고 학교 홈페이지 원래 주소로만 연결합니다." },
  { title: "안 쓰는 기기는 지워요", body: "알림을 끄면 바로, 반년 동안 앱을 열지 않은 기기는 자동으로 목록에서 지웁니다." },
];

const FAQ = [
  ["회원가입을 해야 하나요?", "아니요. 앱을 설치하고 우리 학교를 고르면 바로 알림을 받습니다. 이름이나 전화번호도 묻지 않아요."],
  ["돈이 드나요?", "무료입니다. 광고도 없어요."],
  ["우리 학교가 목록에 없어요.", "운영자가 학교 홈페이지 게시판을 하나씩 확인해서 등록합니다. 아래 ‘학교 추가 요청’으로 학교 이름을 알려 주세요."],
  ["알림이 안 와요.", "앱의 설정 → 알림 아래 문구를 확인해 주세요. ‘연결되었습니다’가 보이면 정상이고, 학교에 새 글이 올라와야 알림이 옵니다. 삼성 휴대폰은 설정 → 배터리에서 이 앱의 백그라운드 사용 제한을 풀어 주세요."],
  ["예전 가정통신문도 알림이 오나요?", "아니요. 처음 등록할 때 있던 글은 목록에만 보이고, 그 뒤에 새로 올라온 글(작성일 최근 3일 이내)만 알려 드려요. 알림이 한꺼번에 쏟아지지 않게 하려고요."],
  ["첨부파일이 안 열려요.", "가정통신문은 대부분 한글(hwp) 파일이에요. 휴대폰에 무료 앱 ‘한컴오피스 Viewer’를 설치하면 열립니다."],
  ["학교 홈페이지에 부담이 되지 않나요?", "게시판마다 10분 이상 간격으로 첫 페이지만 읽고, 글 내용은 새 글일 때 딱 한 번만 읽어요. 사람이 가끔 들어가 보는 정도의 부담입니다."],
  ["아이폰도 되나요?", "지금은 안드로이드부터 시험하고 있어요. 아이폰은 준비 중입니다."],
];

export default async function Home() {
  const schools = await activeSchools();
  const groups = groupByRegion(schools);
  const { android, ios, contact } = appLinks();

  return (
    <>
      {/* 첫 화면 */}
      <section className="lp-hero lp-paper">
        <div className="lp-wrap lp-hero-in">
          <div className="lp-hero-text">
            <p className="lp-eyebrow">학부모·학생용 무료 알림 앱</p>
            <h1>
              새 가정통신문,
              <br />
              <span className="lp-mark-line">놓치지 않게.</span>
            </h1>
            <p className="lp-lead">
              학교 홈페이지에 가정통신문이 올라오면 휴대폰으로 바로 알려 드려요.
              가입도, 이름·전화번호 입력도 없이 <strong>우리 학교만 고르면 끝</strong>이에요.
            </p>
            <div className="lp-cta">
              <a className="lp-btn lp-btn-dark" href={android || "#start"}>
                안드로이드 앱 받기
              </a>
              <a className="lp-btn lp-btn-line" href="#how">
                어떻게 동작하나요?
              </a>
            </div>
            <p className="lp-proof">
              지금 <strong>{schools.length}개 학교</strong>의 가정통신문을 알려 드리고 있어요.
            </p>
          </div>

          <PhoneMock />
        </div>
      </section>

      {/* 하루 흐름 */}
      <section id="how" className="lp-sec">
        <div className="lp-wrap">
          <h2 className="lp-h2">
            학부모의 하루를
            <br />
            따라가 볼게요.
          </h2>
          <p className="lp-sub">가정통신문이 올라와서 가족에게 전해지기까지, 이 앱이 맡는 일이에요.</p>
          <ol className="lp-day">
            {DAY.map((d) => (
              <li key={d.time}>
                <span className="lp-time">{d.time}</span>
                <div>
                  <h3>{d.title}</h3>
                  <p>{d.body}</p>
                  <span className="lp-tag">{d.tag}</span>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* 학교 목록 */}
      <section id="schools" className="lp-sec lp-sec-tint">
        <div className="lp-wrap">
          <h2 className="lp-h2">알림 받는 학교</h2>
          <p className="lp-sub">
            운영자가 학교 홈페이지 게시판을 직접 확인하고 등록한 학교예요. 앱에서 이 중 우리 학교를 고르면 됩니다.
          </p>
          {groups.length ? (
            <div className="lp-schools">
              {groups.map((g) => (
                <div key={g.region} className="lp-card">
                  <h3>{g.region}</h3>
                  <ul>
                    {g.schools.map((s) => (
                      <li key={s.id}>{s.name}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ) : (
            <p className="lp-empty">곧 첫 학교가 등록될 예정이에요.</p>
          )}
          <p className="lp-note">
            우리 학교가 없나요?{" "}
            {contact ? (
              <a href={`mailto:${contact}?subject=${encodeURIComponent("학교 추가 요청")}`}>학교 추가 요청하기 →</a>
            ) : (
              <span>학교 추가 요청 창구는 곧 열려요.</span>
            )}
          </p>
        </div>
      </section>

      {/* 개인정보 */}
      <section id="privacy" className="lp-sec">
        <div className="lp-wrap">
          <h2 className="lp-h2">
            우리 가족 정보는
            <br />
            받지 않아요.
          </h2>
          <p className="lp-sub">
            무엇을 저장하고 언제 지우는지 그대로 적었어요. 자세한 내용은 <Link href="/privacy">개인정보 처리방침</Link>에 있어요.
          </p>
          <div className="lp-grid4">
            {PRIVACY.map((p, i) => (
              <div key={p.title} className="lp-card lp-card-num">
                <span className="lp-num">{String(i + 1).padStart(2, "0")}</span>
                <h3>{p.title}</h3>
                <p>{p.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 학교 홈페이지 예의 */}
      <section className="lp-sec lp-sec-dark">
        <div className="lp-wrap lp-split">
          <h2 className="lp-h2">
            학교 홈페이지에는
            <br />
            조용히 다녀가요.
          </h2>
          <ul className="lp-checks">
            <li>게시판마다 <strong>10분 이상</strong> 간격으로 확인</li>
            <li>목록은 <strong>첫 페이지만</strong> 읽기</li>
            <li>글 내용은 <strong>새 글일 때 한 번만</strong></li>
            <li>첨부파일은 <strong>복사하지 않고 링크만</strong></li>
          </ul>
        </div>
      </section>

      {/* 자주 묻는 질문 */}
      <section id="faq" className="lp-sec">
        <div className="lp-wrap lp-narrow">
          <h2 className="lp-h2">자주 묻는 질문</h2>
          <div className="lp-faq">
            {FAQ.map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* 새 소식 */}
      <section id="updates" className="lp-sec lp-sec-tint">
        <div className="lp-wrap">
          <h2 className="lp-h2">조금씩 나아지고 있어요.</h2>
          <p className="lp-sub">써 보신 분들의 의견으로 계속 고치고 더하고 있어요.</p>
          <div className="lp-updates">
            {UPDATES.map((u) => (
              <article key={`${u.date}-${u.title}`} className="lp-card">
                <time dateTime={u.date}>{u.date.replaceAll("-", ". ")}</time>
                <h3>{u.title}</h3>
                <ul>
                  {u.items.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 시작하기 */}
      <section id="start" className="lp-sec lp-paper lp-end">
        <div className="lp-wrap lp-narrow lp-center">
          <h2 className="lp-h2">
            지금 우리 학교를
            <br />
            골라 보세요.
          </h2>
          <p className="lp-sub">앱을 설치하고 학교 이름만 고르면 준비 끝이에요.</p>
          <div className="lp-cta lp-cta-center">
            {android ? (
              <a className="lp-btn lp-btn-dark" href={android}>안드로이드 앱 받기</a>
            ) : (
              <span className="lp-btn lp-btn-dark is-off" aria-disabled="true">안드로이드 · 곧 Play 스토어에</span>
            )}
            {ios ? (
              <a className="lp-btn lp-btn-line" href={ios}>아이폰 앱 받기</a>
            ) : (
              <span className="lp-btn lp-btn-line is-off" aria-disabled="true">아이폰 · 준비 중</span>
            )}
          </div>
        </div>
      </section>
    </>
  );
}

/** 휴대폰 모양 그림: 알림 한 개 + 앱 목록 (예시 글) */
function PhoneMock() {
  return (
    <div className="lp-phone-area" aria-hidden>
      <div className="lp-push">
        <img src="/icon.png" alt="" width="36" height="36" className="lp-push-icon" />
        <div>
          <div className="lp-push-top">
            <b>컴알림</b>
            <span>지금</span>
          </div>
          <div className="lp-push-title">○○중학교 새 가정통신문</div>
          <div className="lp-push-body">2학기 현장체험학습 참가 신청 안내</div>
        </div>
      </div>
      <div className="lp-phone">
        <div className="lp-phone-notch" />
        <div className="lp-phone-screen">
          <div className="lp-app-head">
            <small>○○중학교</small>
            <b>가정통신문</b>
          </div>
          {[
            ["2학기 현장체험학습 참가 신청 안내", "오늘", true],
            ["겨울방학 방과후학교 수강 신청", "어제", true],
            ["학교폭력 예방 교육 안내", "12. 8.", false],
            ["학부모 상담 주간 운영 안내", "12. 5.", false],
          ].map(([t, d, isNew]) => (
            <div key={t} className="lp-app-row">
              <div>
                {isNew ? <span className="lp-new">새 글</span> : null}
                <span className="lp-app-title">{t}</span>
              </div>
              <small>{d}</small>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
