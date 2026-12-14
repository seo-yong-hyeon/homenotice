import Link from "next/link";
import LandingMotion from "@/components/LandingMotion";
import SchoolRequestForm from "@/components/SchoolRequestForm";
import { activeSchools, appLinks, groupByRegion, noticeCount, UPDATES } from "@/lib/public-info";

// 학교 목록은 10분마다 새로 읽는다(방문할 때마다 데이터베이스를 읽지 않게).
export const revalidate = 600;

const STEPS = [
  { n: 1, title: "우리 학교 고르기", body: "앱을 열고 학교 이름을 찾아 누르세요. 형제자매가 다른 학교에 다니면 여러 곳을 골라도 돼요." },
  { n: 2, title: "알림 켜기", body: "‘알림 받기’ 한 번이면 준비 끝. 이름이나 전화번호는 묻지 않아요." },
  { n: 3, title: "새 통신문은 휴대폰에서", body: "학교 홈페이지에 새 가정통신문이 올라오면 알림이 와요. 누르면 바로 내용이 열려요." },
];

const FEATURES = [
  { icon: "📎", title: "첨부파일 바로 열기", body: "한글(hwp)·PDF 파일 이름을 눌러 바로 확인. 안 열리면 무료 뷰어 앱을 안내해 드려요." },
  { icon: "💬", title: "가족에게 보내기", body: "카카오톡·문자로 제목과 원문 주소를 보내요. 앱이 없는 가족도 바로 봐요." },
  { icon: "🔎", title: "지난 통신문 찾기", body: "‘방과후’, ‘체험학습’처럼 낱말로 지난 가정통신문을 찾아요." },
  { icon: "🔠", title: "큰 글씨·어두운 화면", body: "글자 크기를 세 단계로 키우고, 밤에는 어두운 화면으로 편하게 봐요." },
];

const FLOATS = [
  { icon: "🔔", text: "새 글이 오면 바로 알림" },
  { icon: "📎", text: "첨부파일 바로 열기" },
  { icon: "🏫", text: "학교만 고르면 끝" },
  { icon: "🔒", text: "가입·로그인 없음" },
];

const STORY = [
  { title: "학교 홈페이지에 새 글", body: "선생님이 가정통신문 게시판에 새 글을 올려요." },
  { title: "컴알림이 확인해요", body: "10분마다 게시판 첫 페이지를 조용히 살펴보고, 새 글을 찾아내요." },
  { title: "휴대폰에 알림 도착", body: "고른 학교의 새 통신문만 알려 드려요. 누르면 바로 원문이 열려요." },
];

const CHANGES = [
  { icon: "🔔", before: "홈페이지에 매일 들어가 확인", after: "새 글이 올라오면 알림이", body: "궁금할 때마다 찾아 들어가지 않아도, 새 통신문이 생기면 먼저 알려 드려요." },
  { icon: "🎒", before: "가방 속에서 구겨진 종이 통신문", after: "휴대폰에서 바로, 첨부파일까지", body: "제목·내용·한글(hwp)·PDF 파일을 휴대폰에서 바로 열어 봐요." },
  { icon: "👨‍👩‍👧", before: "가족에게 내용을 다시 설명", after: "링크 하나로 함께 확인", body: "카카오톡·문자로 원문 주소를 보내면 앱이 없는 가족도 같은 글을 봐요." },
];

const VOICES = [
  { icon: "💼", who: "일하는 학부모", tag: "낮에 홈페이지를 볼 틈이 없을 때", text: "신청 마감이 있는 체험학습·방과후 안내를 퇴근 뒤에야 알게 되는 일이 줄어요." },
  { icon: "🧒", who: "형제자매가 있는 가정", tag: "학교가 서로 다를 때", text: "초등학교와 중학교를 함께 골라 두면 두 학교 소식이 한곳에 모여요." },
  { icon: "🎓", who: "학생", tag: "스스로 챙기고 싶을 때", text: "부모님께 듣기 전에 내 학교 공지를 먼저 확인할 수 있어요." },
];

const KEEP = ["알림을 보낼 기기 주소(푸시 토큰)", "고른 학교", "학부모/학생 구분 (고를 때만)"];
const NEVER = ["이름", "전화번호", "이메일", "학년·반", "위치"];

const POLITE = [
  { big: "10분+", label: "게시판 확인 간격" },
  { big: "1쪽", label: "목록은 첫 페이지만" },
  { big: "1번", label: "글 내용은 새 글일 때만" },
  { big: "0개", label: "서버에 복사하는 첨부파일" },
];

const FAQ = [
  ["돈이 드나요?", "무료이고 광고도 없어요."],
  ["가입해야 하나요?", "아니요. 앱에서 학교만 고르면 바로 알림을 받아요."],
  ["우리 학교가 목록에 없어요.", "운영자가 학교 홈페이지 게시판을 하나씩 확인해서 등록해요. ‘학교 찾기’ 아래 추가 요청으로 학교 이름을 알려 주세요."],
  ["알림이 안 와요.", "앱의 설정 → 알림 아래 문구를 확인해 주세요. ‘연결되었습니다’면 정상이에요. 삼성 휴대폰은 설정 → 배터리에서 이 앱의 백그라운드 사용 제한을 풀어 주세요."],
  ["예전 통신문도 알림이 오나요?", "아니요. 등록할 때 이미 있던 글은 목록에만 보이고, 그 뒤 새로 올라온 글(작성일 최근 3일 이내)만 알려 드려요."],
  ["아이폰도 되나요?", "지금은 안드로이드부터 시작했어요. 아이폰은 준비 중이에요."],
];

export default async function Home() {
  const [schools, notified] = await Promise.all([activeSchools(), noticeCount()]);
  const groups = groupByRegion(schools);
  const { android, ios, contact } = appLinks();
  const latest = UPDATES[0];

  return (
    <>
      <LandingMotion />
      {/* 첫 화면: 가운데 제목 + 둘레에 떠 있는 기능 이름표 */}
      <section className="lp-hero">
        <div className="lp-blob lp-blob-a" aria-hidden />
        <div className="lp-blob lp-blob-b" aria-hidden />
        <ul className="lp-floats" aria-hidden>
          {FLOATS.map((f, i) => (
            <li key={f.text} className={`lp-float lp-float-${i}`}>
              <span>{f.icon}</span>
              {f.text}
            </li>
          ))}
        </ul>
        <div className="lp-wrap lp-hero-in">
          {latest ? (
            <p className="lp-news">
              <span>새 소식</span>
              {latest.title}
            </p>
          ) : null}
          <h1>
            학교에서 온 소식,
            <br />
            <span className="lp-grad-text">가장 먼저 휴대폰으로</span>
          </h1>
          <p className="lp-lead">
            새 가정통신문이 올라오면 컴알림이 바로 알려 드려요. 이제 학교 홈페이지에 매일 들어가 보지 않아도 돼요.
          </p>
          <div className="lp-cta lp-cta-center">
            <a className="lp-btn lp-btn-grad" href={android || "#start"}>
              안드로이드 앱 받기 <span className="lp-arrow" aria-hidden>→</span>
            </a>
            <a className="lp-btn lp-btn-soft" href="#schools">우리 학교 찾기</a>
          </div>
        </div>
        <PhoneShowcase />
      </section>

      {/* 숫자로 보는 컴알림 */}
      <section className="lp-trust">
        <div className="lp-wrap lp-trust-in">
          <div className="lp-trust-main">
            <span>지금</span>
            <b>{schools.length}</b>
            <span>개 학교의 가정통신문을 지켜보고 있어요</span>
          </div>
          <ul className="lp-trust-cards">
            {notified ? (
              <li className="lp-trust-hot">
                <b>{notified.toLocaleString("ko-KR")}건</b>알려 드린 가정통신문
              </li>
            ) : null}
            <li><b>0번</b>가입·로그인</li>
            <li><b>0원</b>이용료 · 광고 없음</li>
            <li><b>10분</b>마다 새 글 확인</li>
          </ul>
        </div>
      </section>

      {/* 알림이 오기까지: 스크롤하는 동안 화면이 멈춰 있고 장면이 바뀐다 */}
      <section className="lp-story" data-story data-steps="3" data-step="2" aria-label="알림이 오기까지">
        <div className="lp-story-pin">
          <div className="lp-wrap lp-story-in">
            <div className="lp-story-text">
              <span className="lp-kicker">알림이 오기까지</span>
              <ol>
                {STORY.map((st, i) => (
                  <li key={st.title} className={`lp-story-step lp-story-step-${i}`}>
                    <b>{i + 1}</b>
                    <div>
                      <h3>{st.title}</h3>
                      <p>{st.body}</p>
                    </div>
                  </li>
                ))}
              </ol>
              <div className="lp-story-bar" aria-hidden><span /></div>
            </div>
            <StoryStage />
          </div>
        </div>
      </section>

      {/* 달라지는 점 */}
      <section className="lp-sec">
        <div className="lp-wrap">
          <header data-reveal className="lp-head lp-head-center">
            <span className="lp-kicker">달라지는 점</span>
            <h2>컴알림을 쓰면 이렇게 바뀌어요</h2>
          </header>
          <div className="lp-changes">
            {CHANGES.map((c, i) => (
              <div key={c.after} data-reveal className="lp-change" style={{ "--d": `${i * 90}ms` }}>
                <span className="lp-change-icon" aria-hidden>{c.icon}</span>
                <p className="lp-before">{c.before}</p>
                <p className="lp-after">{c.after}</p>
                <p className="lp-change-body">{c.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 이용 방법 */}
      <section id="how" className="lp-sec">
        <div className="lp-wrap">
          <header data-reveal className="lp-head">
            <span className="lp-kicker">이용 방법</span>
            <h2>세 번만 누르면 끝나요</h2>
          </header>
          <ol className="lp-steps">
            {STEPS.map((s) => (
              <li key={s.n} data-reveal style={{ "--d": `${s.n * 90 - 90}ms` }}>
                <span className="lp-step-n">{s.n}</span>
                <h3>{s.title}</h3>
                <p>{s.body}</p>
              </li>
            ))}
          </ol>
          <div className="lp-feats">
            {FEATURES.map((f) => (
              <div key={f.title} data-reveal className="lp-feat">
                <span className="lp-feat-icon" aria-hidden>{f.icon}</span>
                <div>
                  <h3>{f.title}</h3>
                  <p>{f.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 학교 찾기 */}
      <section id="schools" className="lp-sec lp-sec-soft">
        <div className="lp-wrap">
          <header data-reveal className="lp-head">
            <span className="lp-kicker">학교 찾기</span>
            <h2>지금 알림을 받을 수 있는 학교</h2>
            <p>운영자가 학교 홈페이지 게시판을 직접 확인하고 등록했어요. 학교를 누르면 앱 없이도 최근 가정통신문을 볼 수 있어요.</p>
          </header>
          {groups.length ? (
            <div className="lp-regions">
              {groups.map((g) => (
                <div key={g.region} className="lp-region">
                  <h3>{g.region}</h3>
                  <ul className="lp-chips">
                    {g.schools.map((s) => (
                      <li key={s.id}>
                        <Link href={`/s/${s.id}`}>{s.name}</Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ) : (
            <p className="lp-muted">곧 첫 학교가 등록될 예정이에요.</p>
          )}
          <div data-reveal className="lp-request">
            <div className="lp-request-head">
              <strong>우리 학교가 없나요?</strong>
              <p>학교 이름을 알려 주시면 게시판을 확인해서 등록해 드릴게요.</p>
            </div>
            <SchoolRequestForm contact={contact} />
          </div>
        </div>
      </section>

      {/* 중간 바로가기 띠 */}
      <section className="lp-band-wrap">
        <div className="lp-wrap">
          <a data-reveal className="lp-band" href={android || "#start"}>
            <span>오늘부터 우리 학교 소식을 휴대폰으로 받아 보세요</span>
            <span className="lp-band-go">
              시작하기 <span className="lp-arrow" aria-hidden>→</span>
            </span>
          </a>
        </div>
      </section>

      {/* 개인정보 */}
      <section id="privacy" className="lp-sec">
        <div className="lp-wrap">
          <header data-reveal className="lp-head">
            <span className="lp-kicker">개인정보</span>
            <h2>필요한 것만, 아주 조금만</h2>
            <p>
              로그인이 없는 앱이라 사람을 알아볼 수 있는 정보가 서버에 없어요.{" "}
              <Link href="/privacy">개인정보 처리방침 보기</Link>
            </p>
          </header>
          <div className="lp-compare">
            <div data-reveal className="lp-compare-col lp-keep">
              <h3>저장하는 것</h3>
              <ul>
                {KEEP.map((k) => (
                  <li key={k}>{k}</li>
                ))}
              </ul>
              <p>알림을 끄면 바로, 반년 동안 앱을 안 열면 자동으로 지워요.</p>
            </div>
            <div data-reveal className="lp-compare-col lp-never" style={{ "--d": "120ms" }}>
              <h3>절대 묻지 않는 것</h3>
              <ul>
                {NEVER.map((k) => (
                  <li key={k}>{k}</li>
                ))}
              </ul>
              <p>첨부파일도 서버에 복사하지 않고 학교 홈페이지 링크로만 열어요.</p>
            </div>
          </div>
        </div>
      </section>

      {/* 학교 홈페이지 배려 */}
      <section className="lp-sec lp-sec-soft">
        <div className="lp-wrap">
          <header data-reveal className="lp-head">
            <span className="lp-kicker">학교 홈페이지 배려</span>
            <h2>학교 서버에 부담 주지 않게</h2>
            <p>사람이 가끔 들어가 보는 정도로만 조용히 확인해요.</p>
          </header>
          <div className="lp-stats">
            {POLITE.map((p, i) => (
              <div key={p.label} data-reveal className="lp-stat" style={{ "--d": `${i * 80}ms` }}>
                <b>{p.big}</b>
                <span>{p.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 이런 분께 좋아요 (실제 후기가 아니라 쓰임새 예시) */}
      <section id="voices" className="lp-sec">
        <div className="lp-wrap">
          <header data-reveal className="lp-head lp-head-center">
            <span className="lp-kicker">이런 분께 좋아요</span>
            <h2>가정마다 쓰는 모습은 달라도</h2>
            <p>컴알림이 특히 도움이 되는 경우를 모았어요.</p>
          </header>
          <div className="lp-voices">
            {VOICES.map((v, i) => (
              <figure key={v.who} data-reveal className="lp-voice" style={{ "--d": `${i * 90}ms` }}>
                <span className="lp-voice-mark" aria-hidden>“</span>
                <blockquote>{v.text}</blockquote>
                <figcaption>
                  <span className="lp-voice-avatar" aria-hidden>{v.icon}</span>
                  <span>
                    <b>{v.who}</b>
                    <small>{v.tag}</small>
                  </span>
                </figcaption>
              </figure>
            ))}
            <div data-reveal className="lp-voice lp-voice-ask">
              <b>써 보신 이야기를 들려주세요</b>
              <p>좋았던 점, 불편했던 점 모두 다음 업데이트에 반영할게요.</p>
              {contact ? (
                <a href={`mailto:${contact}?subject=${encodeURIComponent("[컴알림] 사용 의견")}`}>
                  의견 보내기 <span className="lp-arrow" aria-hidden>→</span>
                </a>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {/* 도움말 */}
      <section id="faq" className="lp-sec">
        <div className="lp-wrap">
          <header data-reveal className="lp-head">
            <span className="lp-kicker">도움말</span>
            <h2>궁금한 점</h2>
          </header>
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

      {/* 시작하기 */}
      <section id="start" className="lp-sec lp-end">
        <div className="lp-wrap">
          <div data-reveal className="lp-cta-card">
            <img src="/icon.png" alt="" width="88" height="88" className="lp-cta-icon" />
            <h2>컴알림으로 시작해 보세요</h2>
            <p>설치하고 학교만 고르면 오늘부터 알림을 받아요.</p>
            <div className="lp-cta lp-cta-center">
              {android ? (
                <a className="lp-btn lp-btn-white" href={android}>안드로이드 앱 받기</a>
              ) : (
                <span className="lp-btn lp-btn-white is-off" aria-disabled="true">안드로이드 · 곧 Play 스토어에</span>
              )}
              {ios ? (
                <a className="lp-btn lp-btn-clear" href={ios}>아이폰 앱 받기</a>
              ) : (
                <span className="lp-btn lp-btn-clear is-off" aria-disabled="true">아이폰 · 준비 중</span>
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

/** 휴대폰 잠금 화면에 알림이 쌓인 그림 (예시 글) */
function PhoneShowcase() {
  const items = [
    ["○○중학교", "2학기 현장체험학습 참가 신청 안내", "지금"],
    ["○○초등학교", "겨울방학 방과후학교 수강 신청", "12분 전"],
    ["○○중학교", "학부모 상담 주간 운영 안내", "어제"],
  ];
  return (
    <div className="lp-wrap lp-show" aria-hidden>
      <div className="lp-phone" data-tilt>
        <div className="lp-phone-notch" />
        <div className="lp-phone-time">8:30</div>
        <div className="lp-phone-date">12월 15일 화요일</div>
        <div className="lp-phone-notes">
          {items.map(([school, title, when], i) => (
            <div key={title} className={`lp-note lp-note-${i}`}>
              <img src="/icon.png" alt="" width="36" height="36" />
              <div>
                <div className="lp-note-top">
                  <b>컴알림</b>
                  <span>{when}</span>
                </div>
                <div className="lp-note-title">{school} 새 가정통신문</div>
                <div className="lp-note-body">{title}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** 이야기 구역의 무대: 학교 게시판 → 확인 → 휴대폰 알림 (예시 글) */
function StoryStage() {
  const rows = ["학부모 상담 주간 운영 안내", "급식 식단표(12월)", "학교폭력 예방 교육 안내"];
  return (
    <div className="lp-stage" aria-hidden>
      <div className="lp-board">
        <div className="lp-board-bar">
          <i /><i /><i />
          <span>○○중학교 › 가정통신문</span>
        </div>
        <ul>
          <li className="lp-board-new">
            <em>새 글</em>겨울방학 방과후학교 수강 신청
          </li>
          {rows.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </div>

      <div className="lp-path">
        <span className="lp-path-dot" />
        <em className="lp-path-tag">🔍 10분마다 확인</em>
      </div>

      <div className="lp-mini">
        <div className="lp-mini-notch" />
        <div className="lp-mini-time">8:42</div>
        <div className="lp-mini-note">
          <img src="/icon.png" alt="" width="30" height="30" />
          <div>
            <div className="lp-note-top">
              <b>컴알림</b>
              <span>지금</span>
            </div>
            <div className="lp-note-title">○○중학교 새 가정통신문</div>
            <div className="lp-note-body">겨울방학 방과후학교 수강 신청</div>
          </div>
        </div>
        <div className="lp-tags">
          <span className="lp-tag lp-tag-0">↑ 어느 학교 소식인지</span>
          <span className="lp-tag lp-tag-1">↑ 통신문 제목까지</span>
          <span className="lp-tag lp-tag-2">누르면 원문이 바로 열려요</span>
        </div>
      </div>
    </div>
  );
}
