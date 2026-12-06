// 저장소 두 가지(개발용 파일, Supabase)가 함께 쓰는 도우미

export const SCHOOL_PATCH_FIELDS = ["status", "name", "homepage", "region", "level"];
export const BOARD_PATCH_FIELDS = ["label", "exclude_keywords", "interval_minutes", "enabled", "platform", "config"];
export const STATUSES = ["draft", "active", "paused"];

export function pickPatch(patch, fields) {
  const out = {};
  for (const f of fields) if (patch[f] !== undefined) out[f] = patch[f];
  return out;
}

/** 글 정렬: 늦게 발견된 글 → 작성일 늦은 글 → 홈페이지 글 번호 큰 글 */
export function byNewest(a, b) {
  return (
    String(b.first_seen_at || "").localeCompare(String(a.first_seen_at || "")) ||
    String(b.posted_at || "").localeCompare(String(a.posted_at || "")) ||
    (Number(b.external_id) || 0) - (Number(a.external_id) || 0)
  );
}

/**
 * 학교 목록 화면용 요약: 학교마다 게시판, 최근 글, 글 수, 마지막 확인 시각, 연속 실패를 붙인다.
 */
export function summarizeSchools(schools, boards, posts) {
  const bySchool = new Map();
  for (const p of posts) {
    if (p.hidden) continue;
    const arr = bySchool.get(p.school_id) || [];
    arr.push(p);
    bySchool.set(p.school_id, arr);
  }
  return schools
    .map((s) => {
      const bs = boards.filter((b) => b.school_id === s.id);
      const ps = (bySchool.get(s.id) || []).sort(byNewest);
      const checked = bs.map((b) => b.last_checked_at).filter(Boolean).sort();
      return {
        ...s,
        boards: bs,
        post_count: ps.length,
        latest_post: ps[0] || null,
        last_checked_at: checked.at(-1) || null,
        fail_count: Math.max(0, ...bs.map((b) => b.fail_count || 0)),
        last_error: bs.find((b) => b.fail_count > 0)?.last_error || null,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, "ko"));
}

/** 수집 한 번의 결과를 게시판 상태 칸에 반영한다(연속 실패 횟수 등) */
export function applyCrawlResult(board, result, at) {
  board.last_checked_at = at;
  if (result.ok) {
    board.last_success_at = at;
    board.last_method = result.method ?? null;
    board.last_error = null;
    board.fail_count = 0;
    board.baseline_done = true;
  } else {
    board.last_error = result.error ?? "알 수 없는 오류";
    board.fail_count = (board.fail_count || 0) + 1;
  }
  return board;
}

/** "급식, 방과후 ,  " → ["급식", "방과후"] (중복 제거, 최대 30개, 한 단어 30자) */
export function parseKeywords(input) {
  const list = Array.isArray(input) ? input : String(input ?? "").split(/[,\n]/);
  return [...new Set(list.map((s) => String(s).trim().slice(0, 30)).filter(Boolean))].slice(0, 30);
}
