// 수집 서버 입구: 버셀 크론이 주기적으로 부른다.
// 지금은 비밀 값 확인만 하고, 실제 수집(트랙 B: packages/core)은 아침에 연결한다.
//
// 연결할 때 할 일 (예상)
//   1. getStore() 로 수집할 게시판 고르기 (enabled, 학교 status active, last_checked_at + interval_minutes 지남, 한 번에 N개)
//   2. core 의 게시판 수집 함수 호출 → 새 글 저장, crawl_logs 기록, baseline/3일 규칙/제외 단어 적용
//   3. 새 글이 있으면 구독 기기에 Expo 푸시 발송
import { NextResponse } from "next/server";
import { isCronAuthorized } from "@/lib/cron";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request) {
  if (!isCronAuthorized(request.headers.get("authorization"))) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  // TODO(트랙 B 연결 예정): packages/core 의 수집 함수를 여기서 부른다.
  return NextResponse.json({ ok: true, connected: false, message: "수집 로직(트랙 B) 연결 예정", checked: 0 });
}
