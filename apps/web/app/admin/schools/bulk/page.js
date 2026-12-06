import { requireAdmin } from "@/lib/auth";
import { env } from "@/lib/config";
import BulkForm from "./BulkForm";

export const metadata = { title: "학교 일괄 등록" };
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function BulkPage() {
  await requireAdmin();
  return (
    <>
      <div className="page-head" style={{ marginTop: 8 }}>
        <div>
          <h1>학교 일괄 등록</h1>
          <p>여러 학교를 한 번에 확인하고, 가정통신문 게시판을 자동으로 찾은 학교만 골라 저장해요.</p>
        </div>
      </div>
      <BulkForm neisKey={!!env("NEIS_API_KEY")} />
    </>
  );
}
