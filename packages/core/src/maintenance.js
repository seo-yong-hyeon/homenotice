// 관리용 작업: 오래된 수집 기록 정리, 고장 게시판 찾기, 구독 통계 (운영자 화면에서 사용)

import { mapLimit } from "./util.js";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * keepDays 일보다 오래된 crawl_logs 를 지운다. 게시판 100개 × 10분마다면 하루 14,400줄이 쌓이므로 주기적으로 지워야 한다.
 * @returns {Promise<number>} 지운 개수
 */
export async function pruneCrawlLogs({ store, now = () => new Date(), keepDays = 30 }) {
  if (!(keepDays > 0)) throw new Error("keepDays 는 1 이상이어야 해요");
  return store.deleteCrawlLogsBefore(new Date(now().getTime() - keepDays * DAY_MS));
}

/**
 * keepDays 일 동안 앱을 한 번도 열지 않은 기기(devices.last_seen_at)를 지운다. 구독도 함께 지워진다.
 * 개인정보 처리방침의 "6개월 동안 앱을 열지 않은 기기 정보 자동 삭제" 약속. 앱은 켤 때마다 등록해 last_seen_at 을 새로 한다.
 * @returns {Promise<number>} 지운 기기 수
 */
export async function pruneStaleDevices({ store, now = () => new Date(), keepDays = 180 }) {
  if (!(keepDays > 0)) throw new Error("keepDays 는 1 이상이어야 해요");
  return store.deleteDevicesSeenBefore(new Date(now().getTime() - keepDays * DAY_MS));
}

/** 한국 시간 새벽 4시대인가 (하루 한 번만 하면 되는 정리 작업을 이때 한다. 10분 간격 cron 이면 이 시간에 여러 번 돌지만 두 번째부터는 지울 게 없음) */
export function isMaintenanceHour(date, hour = 4) {
  const kst = new Date(date.getTime() + 9 * 60 * 60 * 1000);
  return kst.getUTCHours() === hour;
}


/**
 * 손봐야 할 게시판 목록 (운영자 화면의 "고장 게시판"). 심한 것부터.
 *   - 연속 실패가 minFailCount 번 이상
 *   - 실패 횟수는 적어도 마지막 성공이 staleHours 시간보다 오래됨 (실패/성공이 번갈아 나는 경우)
 *   - 한 번도 성공한 적이 없음 (등록 후 확인을 한 번 이상 했는데)
 * @returns {Promise<{board:object, reason:string, severity:number}[]>}
 */
export async function listBrokenBoards({ store, now = () => new Date(), minFailCount = 3, staleHours = 24, statuses = ["active", "draft"] }) {
  const t = now().getTime();
  const boards = await store.listCandidateBoards({ statuses });
  const out = [];
  for (const b of boards) {
    const hoursSinceSuccess = b.lastSuccessAt ? (t - new Date(b.lastSuccessAt).getTime()) / 3_600_000 : null;
    let reason = null;
    if (b.failCount >= minFailCount) reason = `연속 ${b.failCount}번 실패`;
    else if (b.lastCheckedAt && !b.lastSuccessAt) reason = "한 번도 읽지 못함";
    else if (hoursSinceSuccess !== null && hoursSinceSuccess >= staleHours) reason = `${Math.floor(hoursSinceSuccess)}시간째 성공 없음`;
    if (!reason) continue;
    if (b.lastError) reason += ` — ${b.lastError}`;
    out.push({ board: b, reason, severity: b.failCount * 10 + (hoursSinceSuccess ?? 1000) / 24 });
  }
  return out.sort((a, b) => b.severity - a.severity);
}

/**
 * 학교별 구독 기기 수 (개인정보 없이 숫자만). schoolIds 순서대로.
 * @returns {Promise<{schoolId:string, total:number, parent:number, student:number}[]>}
 */
export async function subscriberStats({ store, schoolIds, concurrency = 5 }) {
  return mapLimit(schoolIds, concurrency, async (schoolId) => ({ schoolId, ...(await store.countSubscribers(schoolId)) }));
}
