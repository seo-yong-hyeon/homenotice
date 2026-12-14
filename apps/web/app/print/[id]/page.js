import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import PrintButton from "@/components/PrintButton";
import { CONTACT_EMAIL, SITE_URL, publicSchool } from "@/lib/public-info";

// 선생님이 학부모·학생에게 나눠 줄 A4 설치 안내문. QR 은 학교별 가정통신문 페이지로 연결된다
// (그 페이지에 앱 받기 버튼이 있어서 안드로이드·아이폰·PC 모두 쓸 수 있다).
export const revalidate = 3600;
export const metadata = { title: "설치 안내문 인쇄", robots: { index: false } };

async function load(id) {
  try {
    return await publicSchool(id, { limit: 1 });
  } catch {
    return null;
  }
}

export default async function PrintGuide({ params }) {
  const { id } = await params;
  const data = await load(id);
  if (!data) notFound();
  const { school } = data;
  const target = `${SITE_URL}/s/${school.id}`;
  // QR 은 서버에서 직접 만든다(외부 QR 서비스에 주소를 보내지 않음).
  const qr = await QRCode.toString(target, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#1a2238", light: "#ffffff" } });

  return (
    <div className="pr">
      <div className="pr-tools">
        <Link href={`/s/${school.id}`}>← 돌아가기</Link>
        <span>A4 한 장으로 인쇄돼요. 흑백으로 인쇄해도 QR 은 잘 찍혀요.</span>
        <PrintButton />
      </div>

      <article className="pr-sheet">
        <header className="pr-head">
          <img src="/icon.png" alt="" width="56" height="56" />
          <div>
            <b>컴알림</b>
            <span>새 가정통신문 알림</span>
          </div>
        </header>

        <p className="pr-to">{school.name} 학부모님·학생 여러분께</p>
        <h1>
          가정통신문,
          <br />
          이제 휴대폰 알림으로 받아 보세요
        </h1>
        <p className="pr-lead">
          학교 홈페이지 가정통신문 게시판에 새 글이 올라오면 휴대폰으로 바로 알려 드려요.
          종이 통신문을 잃어버리거나 홈페이지를 매번 확인하지 않아도 돼요.
        </p>

        <section className="pr-main">
          <div className="pr-qr">
            <div className="pr-qr-img" dangerouslySetInnerHTML={{ __html: qr }} />
            <p>휴대폰 카메라로 찍어 주세요</p>
            <small>{target.replace(/^https?:\/\//, "")}</small>
          </div>
          <ol className="pr-steps">
            <li>
              <b>1</b>
              <div>
                <strong>QR 코드 찍기</strong>
                <span>열린 화면에서 ‘새 글 알림 받기’를 눌러 앱을 설치해요.</span>
              </div>
            </li>
            <li>
              <b>2</b>
              <div>
                <strong>‘{school.name}’ 고르기</strong>
                <span>형제자매가 다른 학교에 다니면 여러 학교를 골라도 돼요.</span>
              </div>
            </li>
            <li>
              <b>3</b>
              <div>
                <strong>알림 켜기</strong>
                <span>이제 새 가정통신문이 올라오면 알림이 와요. 누르면 원문이 바로 열려요.</span>
              </div>
            </li>
          </ol>
        </section>

        <ul className="pr-points">
          <li>✓ 회원가입·로그인 없음</li>
          <li>✓ 이름·전화번호를 묻지 않아요</li>
          <li>✓ 무료 · 광고 없음</li>
          <li>✓ 앱이 없어도 QR 화면에서 통신문 목록을 볼 수 있어요</li>
        </ul>

        <footer className="pr-foot">
          컴알림은 학교 홈페이지에 공개된 가정통신문 게시판을 확인해 알려 드리는 무료 서비스예요.
          알림이 오지 않거나 궁금한 점은 {CONTACT_EMAIL} 로 알려 주세요.
        </footer>
      </article>
    </div>
  );
}
