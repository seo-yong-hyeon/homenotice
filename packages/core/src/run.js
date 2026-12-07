// 수집 서버가 부르는 진입점: 수집 대상 고르기 → 게시판마다 수집 → 새 글 알림
//
//   import { runCrawl, createExpoPush } from "@homenotice/core";
//   import { createSupabaseStore } from "@homenotice/core/supabase";
//   const result = await runCrawl({ store: createSupabaseStore({ url, serviceRoleKey }), push: createExpoPush() });

import * as defaultScraper from "@homenotice/scraper";
import { crawlBoard } from "./crawl-board.js";
import { pickDueBoards } from "./select.js";
import { notifyNewPosts } from "./push.js";
import { mapLimit, errorText } from "./util.js";
import { pruneCrawlLogs, pruneStaleDevices, isMaintenanceHour } from "./maintenance.js";

export const RUN_DEFAULTS = {
  limit: 10, // 한 번에 수집할 최대 게시판 수 (서버 함수 실행 시간 제한 안에 끝나도록)
  concurrency: 3, // 동시에 읽는 게시판 수
  statuses: ["active"], // 이 상태의 학교만 수집 (운영 시작 전 draft, 중지 paused 는 제외)
  retryAlertHours: 24, // 발송이 실패해 남은 알림(push_pending)을 이 시간 안에 처음 본 글이면 다음 수집 때 다시 보냄
  keepDeviceDays: 180, // 이 날수 동안 앱을 열지 않은 기기 삭제(개인정보 처리방침 6개월). 0 이면 안 지움
  keepLogDays: 30, // 수집 기록 보관 날수. 한국 시간 새벽 4시대에 이보다 오래된 기록을 지움 (0 이면 안 지움)
};

/**
 * @param {object} args
 * @param {object} args.store 저장소 (createSupabaseStore / createMemoryStore)
 * @param {{send:Function}|null} [args.push] createExpoPush() 결과. null 이면 알림을 보내지 않는다(수집만)
 * @param {{fetchBoard:Function, fetchPostDetail:Function}} [args.scraper] 기본값은 @homenotice/scraper
 * @param {() => Date} [args.now]
 * @param {number} [args.limit]
 * @param {number} [args.concurrency]
 * @param {string[]} [args.statuses]
 * @param {object} [args.crawlOptions] crawlBoard 의 options (recentDays 등)
 * @param {number} [args.keepLogDays]
 * @param {number} [args.keepDeviceDays]
 * @param {number} [args.retryAlertHours] 0 이면 못 보낸 알림을 다시 보내지 않음
 * @param {(msg:string) => void} [args.log]
 */
export async function runCrawl({
  store,
  push = null,
  scraper = defaultScraper,
  now = () => new Date(),
  limit = RUN_DEFAULTS.limit,
  concurrency = RUN_DEFAULTS.concurrency,
  statuses = RUN_DEFAULTS.statuses,
  crawlOptions = {},
  keepLogDays = RUN_DEFAULTS.keepLogDays,
  keepDeviceDays = RUN_DEFAULTS.keepDeviceDays,
  retryAlertHours = RUN_DEFAULTS.retryAlertHours,
  log = () => {},
} = {}) {
  if (!store) throw new Error("runCrawl: store 가 필요해요");
  const startedAt = now();
  const candidates = await store.listCandidateBoards({ statuses });
  const due = pickDueBoards(candidates, startedAt, limit);
  log(`수집 대상 ${due.length}개 / 후보 ${candidates.length}개`);

  const results = await mapLimit(due, concurrency, async (board) => {
    // 동시에 돌던 다른 수집 작업이 먼저 가져갔으면 건너뛴다
    if (!(await store.claimBoard(board, now()))) return { boardId: board.id, skipped: true };
    try {
      const r = await crawlBoard({ board, store, scraper, now, options: crawlOptions });
      log(`${board.schoolName || board.schoolId} ${board.label}: ${r.ok ? `글 ${r.found}개, 새 글 ${r.saved.length}개, 알림 ${r.alerts.length}개` : `실패 - ${r.error}`}`);
      return { ...r, schoolId: board.schoolId, schoolName: board.schoolName };
    } catch (err) {
      // 저장소 오류 등 예상 못 한 문제. 다른 게시판은 계속 진행
      log(`${board.id}: 예상 못 한 오류 - ${errorText(err)}`);
      return { boardId: board.id, ok: false, error: errorText(err), saved: [], alerts: [] };
    }
  });

  const fresh = results.flatMap((r) => (r.alerts || []).map((a) => ({ ...a, schoolName: r.schoolName })));
  let retried = [];
  if (push && retryAlertHours > 0) {
    try {
      const since = new Date(startedAt.getTime() - retryAlertHours * 3_600_000);
      const freshIds = new Set(fresh.map((a) => a.id));
      retried = (await store.listPendingAlerts(since)).filter((a) => !freshIds.has(a.id));
      if (retried.length) log(`지난번에 못 보낸 알림 ${retried.length}개 다시 보냄`);
    } catch (err) {
      log(`못 보낸 알림 조회 오류 - ${errorText(err)}`);
    }
  }
  const alerts = [...retried, ...fresh];
  let notify = null;
  if (push && alerts.length) {
    try {
      notify = await notifyNewPosts({ store, push, alerts, now });
      log(`알림: 학교 ${notify.schools}곳, 기기 ${notify.devices}대, 성공 ${notify.sent}, 실패 ${notify.failed}, 정리한 토큰 ${notify.removedTokens}`);
    } catch (err) {
      notify = { error: errorText(err) };
      log(`알림 오류 - ${notify.error}`);
    }
  }

  let prunedLogs = 0;
  if (keepLogDays > 0 && isMaintenanceHour(startedAt)) {
    try {
      prunedLogs = await pruneCrawlLogs({ store, now, keepDays: keepLogDays });
      if (prunedLogs) log(`오래된 수집 기록 ${prunedLogs}줄 정리`);
    } catch (err) {
      log(`수집 기록 정리 오류 - ${errorText(err)}`);
    }
  }

  let prunedDevices = 0;
  if (keepDeviceDays > 0 && isMaintenanceHour(startedAt)) {
    try {
      prunedDevices = await pruneStaleDevices({ store, now, keepDays: keepDeviceDays });
      if (prunedDevices) log(`오래 쓰지 않은 기기 ${prunedDevices}대 정리`);
    } catch (err) {
      log(`기기 정리 오류 - ${errorText(err)}`);
    }
  }

  const crawled = results.filter((r) => !r.skipped);
  return {
    startedAt: startedAt.toISOString(),
    candidates: candidates.length,
    picked: due.length,
    crawled: crawled.length,
    skipped: results.length - crawled.length,
    failed: crawled.filter((r) => !r.ok).length,
    newPosts: crawled.reduce((n, r) => n + (r.saved?.length || 0), 0),
    alerts: fresh.length,
    retriedAlerts: retried.length,
    notify,
    prunedLogs,
    prunedDevices,
    boards: results.map((r) => ({
      boardId: r.boardId,
      ok: r.skipped ? null : r.ok,
      skipped: !!r.skipped,
      method: r.method,
      found: r.found,
      newPosts: r.saved?.length ?? 0,
      alerts: r.alerts?.length ?? 0,
      hidden: r.hidden ?? 0,
      error: r.error,
      warnings: r.warnings,
    })),
  };
}
