// 수집 서버 입구: Supabase Cron(supabase/migrations/004_cron.sql)이 5분마다 부른다.
// "Authorization: Bearer <CRON_SECRET>" 이 맞을 때만 packages/core 의 수집을 돌린다. 실제 일은 lib/crawl.js.
import { NextResponse } from "next/server";
import { isCronAuthorized } from "@/lib/cron";
import { runScheduledCrawl } from "@/lib/crawl";

export const runtime = "nodejs"; // 학교 서버 인증서(certs/) 처리 때문에 Edge 가 아닌 Node 에서
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request) {
  if (!isCronAuthorized(request.headers.get("authorization"))) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  try {
    return NextResponse.json(await runScheduledCrawl());
  } catch (err) {
    console.error("[crawl] 수집 중 오류", err);
    return NextResponse.json({ ok: false, error: String(err?.message || err) }, { status: 500 });
  }
}
