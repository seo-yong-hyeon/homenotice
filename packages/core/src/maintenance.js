// 관리용 작업: 오래된 수집 기록 정리 등

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * keepDays 일보다 오래된 crawl_logs 를 지운다. 게시판 100개 × 10분마다면 하루 14,400줄이 쌓이므로 주기적으로 지워야 한다.
 * @returns {Promise<number>} 지운 개수
 */
export async function pruneCrawlLogs({ store, now = () => new Date(), keepDays = 30 }) {
  if (!(keepDays > 0)) throw new Error("keepDays 는 1 이상이어야 해요");
  return store.deleteCrawlLogsBefore(new Date(now().getTime() - keepDays * DAY_MS));
}

/** 한국 시간 새벽 4시대인가 (하루 한 번만 하면 되는 정리 작업을 이때 한다. 10분 간격 cron 이면 이 시간에 여러 번 돌지만 두 번째부터는 지울 게 없음) */
export function isMaintenanceHour(date, hour = 4) {
  const kst = new Date(date.getTime() + 9 * 60 * 60 * 1000);
  return kst.getUTCHours() === hour;
}

