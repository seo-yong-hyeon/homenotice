// 학사일정 자동 알림 입구: Supabase Cron(supabase/migrations/007_schedule_alerts.sql)이 저녁마다 10분 간격으로 부른다.
// "Authorization: Bearer <CRON_SECRET>" 이 맞을 때만 실행한다. 실제 일은 lib/schedule-alerts.js.
// ?force=1 을 붙이면 18~21시가 아니어도 실행한다(운영자가 시험할 때).
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { isCronAuthorized } from "@/lib/cron";
import { appMode, env, supabaseConfig } from "@/lib/config";
import { createScheduleDb, runScheduleAlerts } from "@/lib/schedule-alerts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request) {
  if (!isCronAuthorized(request.headers.get("authorization"))) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  if (appMode() !== "supabase") {
    return NextResponse.json({ ok: true, connected: false, message: "Supabase 설정이 없어 실행하지 않았어요(개발용 모드)." });
  }
  try {
    const { url, serviceKey } = supabaseConfig();
    const client = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { createExpoPush } = await import("@homenotice/core");
    const push = createExpoPush({ accessToken: env("EXPO_ACCESS_TOKEN") ?? undefined });
    const force = new URL(request.url).searchParams.get("force") === "1";
    const result = await runScheduleAlerts({
      db: createScheduleDb(client),
      push,
      force,
      log: (line) => console.log(`[schedule] ${line}`),
    });
    return NextResponse.json(result);
  } catch (err) {
    console.error("[schedule] 학사일정 알림 오류", err);
    return NextResponse.json({ ok: false, error: String(err?.message || err) }, { status: 500 });
  }
}
