import { requireAdmin } from "@/lib/auth";
import { env } from "@/lib/config";
import RegisterForm from "./RegisterForm";

export const metadata = { title: "학교 등록" };
// 학교 홈페이지를 읽는 데 시간이 걸릴 수 있어 넉넉히
export const maxDuration = 60;
export const dynamic = "force-dynamic";

export default async function NewSchoolPage() {
  await requireAdmin();
  return (
    <>
      <div className="page-head" style={{ marginTop: 8 }}>
        <div>
          <h1>학교 등록</h1>
          <p>학교를 찾고, 가정통신문 게시판을 확인한 뒤 저장해요.</p>
        </div>
      </div>
      <RegisterForm neisKey={!!env("NEIS_API_KEY")} />
    </>
  );
}
