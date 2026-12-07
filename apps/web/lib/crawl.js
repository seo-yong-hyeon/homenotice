// 수집 서버: 크론이 부르면 packages/core 의 runCrawl 로 게시판을 읽고, 새 글을 저장하고, 알림을 보낸다.
//
// - Supabase 모드에서만 실제로 수집한다(서버 전용 service role key 사용).
// - 개발용 모드에서는 아무것도 하지 않고 안내만 돌려준다.
//   (개발용 모드의 학교 상세 화면 "수집 시험" 버튼은 알림 없이 글만 저장한다.)
import { supabaseConfig, appMode, env } from "./config.js";

/** runCrawl 에 넘길 기본 값. 버셀 함수 최대 60초 안에 끝나도록 한 번에 10개, 동시에 3개. */
export const CRAWL_LIMIT = 10;
export const CRAWL_CONCURRENCY = 3;

/**
 * 크론 한 번 실행.
 * @param {object} [deps] 테스트에서 바꿔 끼우는 부분
 * @param {() => string} [deps.mode]
 * @param {() => object|null} [deps.config]
 * @param {() => Promise<object>} [deps.loadCore] { runCrawl, createExpoPush, createSupabaseStore }
 * @param {(line: string) => void} [deps.log]
 */
export async function runScheduledCrawl(deps = {}) {
  const mode = (deps.mode ?? appMode)();
  if (mode !== "supabase") {
    return { ok: true, connected: false, mode, message: "Supabase 설정이 없어 수집하지 않았어요(개발용 모드)." };
  }
  const config = (deps.config ?? supabaseConfig)();
  const core = await (deps.loadCore ?? loadCore)();
  const store = core.createSupabaseStore({ url: config.url, serviceRoleKey: config.serviceKey });
  // Expo 접근 토큰은 없어도 발송된다(Expo 계정에서 "푸시 보안"을 켰을 때만 필요).
  const push = core.createExpoPush({ accessToken: env("EXPO_ACCESS_TOKEN") ?? undefined });
  const result = await core.runCrawl({
    store,
    push,
    limit: CRAWL_LIMIT,
    concurrency: CRAWL_CONCURRENCY,
    log: deps.log ?? ((line) => console.log(`[crawl] ${line}`)),
  });
  return { ok: true, connected: true, ...result };
}

async function loadCore() {
  const [main, supa] = await Promise.all([import("@homenotice/core"), import("@homenotice/core/supabase")]);
  return { runCrawl: main.runCrawl, createExpoPush: main.createExpoPush, createSupabaseStore: supa.createSupabaseStore };
}
