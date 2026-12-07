// 게시판 진단: 수집이 실패할 때 "어디서 막히는지" 단계별로 보여 준다.
//   1. 홈페이지 연결 (주소·인증서·서버 응답)
//   2. 게시판 글 목록 읽기 (RSS 또는 목록 화면)
//   3. 최신 글 상세 읽기 (작성일·첨부파일)
//   4. 게시판이 살아 있는지 (최근 글 날짜)
// 학교 홈페이지에 부담을 주지 않도록 요청은 많아야 4~5번.
import { createSession, fetchBoard, fetchPostDetail } from "@homenotice/scraper";
import { explainError } from "./boards.js";

const STALE_DAYS = 60;

async function step(name, fn) {
  const t = Date.now();
  try {
    const r = await fn();
    return { name, ok: r.ok !== false, warn: !!r.warn, message: r.message, ms: Date.now() - t, data: r.data };
  } catch (e) {
    const ex = explainError(e);
    return { name, ok: false, message: ex.message, detail: ex.detail || ex.code, ms: Date.now() - t };
  }
}

/** @returns {Promise<{steps:object[], summary:string, ok:boolean}>} */
export async function diagnoseBoard({ homepage, board }, { now = new Date(), deps = { createSession, fetchBoard, fetchPostDetail } } = {}) {
  const steps = [];

  steps.push(
    await step("홈페이지 연결", async () => {
      const session = deps.createSession();
      const r = await session.get(homepage, { followScript: true });
      if (r.status >= 400) return { ok: false, message: `학교 서버가 오류 응답(${r.status})을 보냈어요.` };
      const moved = new URL(r.url).host !== new URL(homepage).host;
      return {
        message: `응답 ${r.status}${moved ? ` · ${new URL(r.url).host} 로 이동함` : ""}`,
        warn: moved,
      };
    }),
  );

  let posts = null;
  steps.push(
    await step("게시판 글 목록 읽기", async () => {
      const r = await deps.fetchBoard({ platform: board.platform, config: board.config, excludeKeywords: board.exclude_keywords });
      posts = r.posts;
      if (!posts.length) return { ok: false, message: "글을 하나도 찾지 못했어요. 게시판 주소가 바뀌었을 수 있어요." };
      const how = r.method === "rss" ? "RSS" : "목록 화면";
      const note = r.method === "list" && board.platform === "nuri" && board.config?.rss !== false ? " (RSS 가 꺼져 있어 목록 화면으로 읽음)" : "";
      return { message: `${how}로 글 ${posts.length}개를 읽었어요${note}.`, data: { method: r.method } };
    }),
  );

  let detail = null;
  if (posts?.length) {
    const first = posts.find((p) => !p.pinned) || posts[0];
    steps.push(
      await step("최신 글 상세 읽기", async () => {
        detail = await deps.fetchPostDetail({ platform: board.platform, config: board.config }, first);
        const parts = [`“${first.title.slice(0, 40)}”`, `작성일 ${detail.postedAt || "못 찾음"}`, `첨부 ${detail.attachments?.length ?? 0}개`];
        return { message: parts.join(" · "), warn: !detail.postedAt };
      }),
    );

    const dates = [detail?.postedAt, ...posts.map((p) => p.postedAt)].filter(Boolean).sort();
    const newest = dates.at(-1);
    steps.push(
      await step("게시판이 살아 있는지", async () => {
        if (!newest) return { message: "작성일을 알 수 없어 판단하지 못했어요.", warn: true };
        const days = Math.floor((now - new Date(`${newest}T00:00:00+09:00`)) / 86400000);
        if (days > STALE_DAYS) {
          return { message: `가장 최근 글이 ${days}일 전(${newest})이에요. 학교가 다른 게시판을 쓰기 시작했는지 확인해 보세요.`, warn: true };
        }
        return { message: `가장 최근 글: ${newest} (${days <= 0 ? "오늘" : `${days}일 전`})` };
      }),
    );
  }

  const firstBad = steps.find((s) => !s.ok);
  const anyWarn = steps.some((s) => s.warn);
  const summary = firstBad
    ? `“${firstBad.name}” 단계에서 막혔어요.`
    : anyWarn
      ? "읽기는 되지만 확인할 점이 있어요."
      : "모든 단계가 정상이에요.";
  return { ok: !firstBad, summary, steps };
}
