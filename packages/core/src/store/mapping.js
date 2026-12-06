// DB 행(snake_case) ↔ 코드 안 객체(camelCase) 바꾸기. 메모리·Supabase 저장소가 함께 쓴다.

/** updateBoard(patch) 에서 쓸 수 있는 항목 → DB 열 이름 */
export const BOARD_COLUMNS = {
  baselineDone: "baseline_done",
  lastCheckedAt: "last_checked_at",
  lastSuccessAt: "last_success_at",
  lastMethod: "last_method",
  lastError: "last_error",
  failCount: "fail_count",
  enabled: "enabled",
};

/** boards 행(+ schools 를 붙여 읽은 것) → 수집에 쓰는 게시판 객체 */
export function boardFromRow(row) {
  const school = row.schools || {};
  return {
    id: row.id,
    schoolId: row.school_id,
    schoolName: school.name ?? null,
    schoolStatus: school.status ?? null,
    platform: row.platform,
    label: row.label,
    config: row.config,
    excludeKeywords: row.exclude_keywords || [],
    intervalMinutes: row.interval_minutes ?? 10,
    enabled: row.enabled,
    baselineDone: !!row.baseline_done,
    lastCheckedAt: row.last_checked_at ?? null,
    lastSuccessAt: row.last_success_at ?? null,
    failCount: row.fail_count ?? 0,
    lastError: row.last_error ?? null,
    lastMethod: row.last_method ?? null,
    createdAt: row.created_at ?? null,
  };
}

/** updateBoard 의 patch → DB 에 쓸 행 */
export function boardPatchToRow(patch) {
  const row = {};
  for (const [k, v] of Object.entries(patch)) {
    const col = BOARD_COLUMNS[k];
    if (!col) throw new Error(`알 수 없는 게시판 항목: ${k}`);
    row[col] = v instanceof Date ? v.toISOString() : v;
  }
  return row;
}

/** insertPosts 의 글 → posts 행 */
export function postToRow(p) {
  return {
    board_id: p.boardId,
    school_id: p.schoolId,
    external_id: String(p.externalId),
    title: p.title,
    category: p.category ?? null,
    url: p.url,
    posted_at: p.postedAt ?? null,
    attachments: p.attachments ?? [],
    notify: p.notify ?? true,
    push_pending: !!p.pushPending,
    first_seen_at: p.firstSeenAt instanceof Date ? p.firstSeenAt.toISOString() : p.firstSeenAt,
  };
}
