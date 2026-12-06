// 게시판 하나 수집하기
//
//   1) scraper.fetchBoard 로 첫 페이지 글 목록을 읽는다
//   2) 저장소에 없는 글(처음 보는 글)만 골라 scraper.fetchPostDetail 로 상세(작성일·첨부파일)를 한 번 읽는다
//   3) 새 글을 저장하고, 알림 보낼 글을 고른다
//        - 처음 등록한 게시판(baseline_done=false)은 저장만 하고 알림 없음
//        - 작성일이 최근 3일 이내인 글만 (홈페이지 개편으로 번호가 바뀌어도 알림 폭탄 방지)
//        - 제목에 제외 단어가 있으면 notify=false (목록에는 보이지만 알림은 없음)
//   4) 홈페이지에서 지워진 글은 숨기고(hidden), 다시 나타나면 되살린다
//   5) 게시판 상태(마지막 확인 시각, 연속 실패 횟수, 오류)와 crawl_logs 를 기록한다

import { splitCategory, isExcluded } from "@homenotice/scraper";
import { isRecent, errorText, sleep } from "./util.js";

export const CRAWL_DEFAULTS = {
  recentDays: 3, // 작성일이 이 날수 이내인 글만 알림
  maxDetailsPerRun: 30, // 한 번에 상세를 읽는 최대 글 수 (학교 서버 보호). 남은 글은 다음 수집 때
  detailDelayMs: 0, // 상세를 연달아 읽을 때 사이 간격(ms)
  maxAlertsPerRun: 10, // 한 번에 이보다 많은 새 글이 알림 대상이면 개편 등으로 보고 알림을 보내지 않음
  maxUndatedAlerts: 3, // 작성일을 모르는 새 글은 이 개수 이하일 때만 알림
};

/**
 * @param {object} args
 * @param {object} args.board   저장소의 게시판 객체 (listCandidateBoards 가 돌려준 것)
 * @param {object} args.store   저장소 (store/memory.js 의 인터페이스)
 * @param {{fetchBoard:Function, fetchPostDetail:Function}} args.scraper
 * @param {() => Date} [args.now]
 * @param {Partial<typeof CRAWL_DEFAULTS>} [args.options]
 * @returns {Promise<{boardId, ok:boolean, method?:string, found:number, saved:object[], alerts:object[], hidden:number, restored:number, error?:string, warnings:string[]}>}
 */
export async function crawlBoard({ board, store, scraper, now = () => new Date(), options = {} }) {
  const opt = { ...CRAWL_DEFAULTS, ...options };
  const startedAt = now();
  const warnings = [];

  let method;
  let posts;
  try {
    const res = await scraper.fetchBoard({ platform: board.platform, config: board.config, excludeKeywords: board.excludeKeywords });
    method = res.method;
    posts = dedupe(res.posts || []);
    if (posts.length === 0) throw new Error("글을 하나도 읽지 못했어요. 홈페이지 구조가 바뀌었을 수 있어요.");
  } catch (err) {
    const error = errorText(err);
    await store.updateBoard(board.id, {
      lastCheckedAt: startedAt,
      lastError: error,
      failCount: (board.failCount || 0) + 1,
      ...(method ? { lastMethod: method } : {}),
    });
    await store.addCrawlLog({ boardId: board.id, startedAt, ok: false, method, found: posts?.length ?? null, newPosts: 0, error });
    return { boardId: board.id, ok: false, method, found: posts?.length ?? 0, saved: [], alerts: [], hidden: 0, restored: 0, error, warnings };
  }

  // 처음 보는 글 찾기
  const known = await store.findPosts(board.id, posts.map((p) => p.externalId));
  const knownIds = new Set(known.map((k) => k.externalId));
  const fresh = posts.filter((p) => !knownIds.has(p.externalId));
  const toRead = fresh.slice(0, opt.maxDetailsPerRun);
  const allRead = toRead.length === fresh.length;
  if (!allRead) warnings.push(`새 글 ${fresh.length}개 중 ${toRead.length}개만 읽음 (나머지는 다음 수집 때)`);

  // 새 글 상세 읽기 (새 글일 때 한 번만)
  const firstSeenAt = now();
  const rows = [];
  for (const [i, post] of toRead.entries()) {
    if (i > 0) await sleep(opt.detailDelayMs);
    let detail = {};
    try {
      detail = (await scraper.fetchPostDetail({ platform: board.platform, config: board.config }, post)) || {};
    } catch (err) {
      warnings.push(`상세 읽기 실패(${post.externalId}): ${errorText(err, 200)}`);
    }
    const title = detail.title || post.title;
    rows.push({
      boardId: board.id,
      schoolId: board.schoolId,
      externalId: post.externalId,
      title,
      category: splitCategory(title).category ?? post.category ?? null,
      url: post.url,
      postedAt: detail.postedAt || post.postedAt || null,
      attachments: detail.attachments || [],
      notify: !isExcluded(title, board.excludeKeywords || []),
      firstSeenAt,
    });
  }

  // 알림 보낼 글 고르기 (저장 전에 정해서 push_pending 으로 함께 저장 → 발송이 실패해도 다음 수집 때 다시 보냄)
  let alertRows = [];
  if (board.baselineDone) {
    const candidates = rows.filter((p) => p.notify);
    const dated = candidates.filter((p) => p.postedAt && isRecent(p.postedAt, startedAt, opt.recentDays));
    const undated = candidates.filter((p) => !p.postedAt);
    alertRows = [...dated, ...(undated.length <= opt.maxUndatedAlerts ? undated : [])];
    if (undated.length > opt.maxUndatedAlerts) warnings.push(`작성일을 모르는 새 글 ${undated.length}개는 알림 생략`);
    if (alertRows.length > opt.maxAlertsPerRun) {
      warnings.push(`알림 대상이 ${alertRows.length}개로 너무 많아 알림 생략 (홈페이지 개편 의심)`);
      alertRows = [];
    }
  }
  for (const r of alertRows) r.pushPending = true;

  // 저장 (동시에 다른 수집이 먼저 넣은 글은 건너뛰므로, 실제로 저장된 것만 이어서 처리)
  const inserted = rows.length ? await store.insertPosts(rows) : [];
  const idByExt = new Map(inserted.map((s) => [String(s.externalId), s.id]));
  const saved = rows.filter((r) => idByExt.has(r.externalId)).map((r) => ({ ...r, id: idByExt.get(r.externalId) }));
  const alerts = saved.filter((r) => r.pushPending);

  // 홈페이지에서 사라진 글 숨기기 / 다시 나타난 글 되살리기
  const restoreIds = known.filter((k) => k.hidden).map((k) => k.id);
  if (restoreIds.length) await store.setPostsHidden(restoreIds, false);
  const hideIds = await findRemoved(store, board.id, posts);
  if (hideIds.length) await store.setPostsHidden(hideIds, true);

  await store.updateBoard(board.id, {
    lastCheckedAt: startedAt,
    lastSuccessAt: startedAt,
    lastMethod: method,
    lastError: null,
    failCount: 0,
    ...(!board.baselineDone && allRead ? { baselineDone: true } : {}),
  });
  await store.addCrawlLog({
    boardId: board.id,
    startedAt,
    ok: true,
    method,
    found: posts.length,
    newPosts: saved.length,
    error: warnings.length ? warnings.join(" / ").slice(0, 500) : null,
  });

  return {
    boardId: board.id,
    ok: true,
    method,
    found: posts.length,
    saved,
    alerts,
    hidden: hideIds.length,
    restored: restoreIds.length,
    warnings,
  };
}

function dedupe(posts) {
  const seen = new Set();
  const out = [];
  for (const p of posts) {
    const id = String(p.externalId ?? "");
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push({ ...p, externalId: id });
  }
  return out;
}

/**
 * 첫 페이지만 읽으므로 "목록에 없음" 이 곧 "지워짐" 은 아니다(뒤 페이지로 밀려났을 수 있음).
 * 그래서 글 번호가 숫자일 때, 지금 목록의 가운데 번호보다 큰데(= 아직 첫 페이지에 있어야 할 최근 글) 목록에 없는 글만 지워진 것으로 본다.
 * 가운데 번호를 쓰는 까닭: 맨 위에 고정된 오래된 공지가 있어도 기준이 흔들리지 않게.
 */
async function findRemoved(store, boardId, posts) {
  const nums = posts.map((p) => p.externalId).filter((id) => /^\d{1,15}$/.test(id)).map(Number);
  if (nums.length < 3 || nums.length !== posts.length) return [];
  nums.sort((a, b) => b - a);
  const median = nums[Math.floor((nums.length - 1) / 2)];
  const onPage = new Set(posts.map((p) => p.externalId));
  const recent = await store.listRecentPosts(boardId, posts.length * 2);
  return recent
    .filter((r) => !r.hidden && !onPage.has(r.externalId) && /^\d{1,15}$/.test(r.externalId) && Number(r.externalId) > median)
    .map((r) => r.id);
}
