// 수집 대상 고르기: 마지막 확인 후 interval_minutes 가 지난 게시판만, 오래 기다린 것부터 한 번에 limit 개

/** 학교 홈페이지 예의: 설정값이 작아도 게시판당 최소 10분 간격 */
export const MIN_INTERVAL_MINUTES = 10;

/** 이 게시판을 지금 읽어도 되나? */
export function isDue(board, now) {
  if (!board.enabled) return false;
  if (!board.lastCheckedAt) return true;
  const minutes = Math.max(board.intervalMinutes || 0, MIN_INTERVAL_MINUTES);
  return now.getTime() - new Date(board.lastCheckedAt).getTime() >= minutes * 60_000;
}

/**
 * @param {object[]} boards 저장소의 게시판 목록
 * @param {Date} now
 * @param {number} limit 한 번에 고를 최대 개수
 */
export function pickDueBoards(boards, now, limit) {
  const time = (b) => (b.lastCheckedAt ? new Date(b.lastCheckedAt).getTime() : -Infinity);
  return boards
    .filter((b) => isDue(b, now))
    .sort((a, b) => time(a) - time(b)) // 한 번도 안 읽은 것 → 가장 오래 기다린 것 순
    .slice(0, limit);
}
