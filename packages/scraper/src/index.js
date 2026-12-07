// 가정통신문 게시판 읽기 모듈의 입구
//
//   detect(homepage)        학교 홈페이지 → 어떤 시스템인지 + 가정통신문 게시판 후보 (운영자 등록 화면에서 사용)
//   fetchBoard(board)       등록된 게시판 → 최신 글 목록 (수집 서버에서 사용)
//   fetchPostDetail(board, id) 글 하나 → 작성일, 첨부파일
//
// 새 게시판 시스템을 지원하려면 platforms/ 에 파일을 하나 만들고 아래 PLATFORMS 에 넣으면 된다.
// 각 플랫폼은 { id, label, matches(html), discover(html,url), listBoards(html,url), configFromUrl(url), boardUrl(config),
//               fetchPosts(session,config), fetchDetail(session,config,post) } 를 가진다.
import * as nuri from "./platforms/nuri.js";
import * as egov from "./platforms/egov.js";
import * as seoul from "./platforms/seoul.js";
import * as usm from "./platforms/usm.js";
import * as xboard from "./platforms/xboard.js";
import { createSession } from "./http.js";
import { splitCategory, isExcluded } from "./text.js";
import { WEAK_SCORE, rankNoticeBoards } from "./rank.js";

// 순서가 중요하다: 앞의 것부터 matches() 를 확인한다. seoul 은 메뉴 모양만 보므로 맨 뒤.
export const PLATFORMS = { [nuri.id]: nuri, [egov.id]: egov, [usm.id]: usm, [xboard.id]: xboard, [seoul.id]: seoul };
export { createSession } from "./http.js";
export * from "./text.js";

function normalizeHomepage(input) {
  let s = String(input || "").trim();
  if (!s) throw new Error("홈페이지 주소가 비어 있어요");
  if (!/^https?:\/\//i.test(s)) s = "http://" + s;
  return new URL(s).href;
}

/** 주소에서 www. 를 뗀 것 (www 가 없으면 null) */
function withoutWww(url) {
  const u = new URL(url);
  if (!u.hostname.startsWith("www.")) return null;
  u.hostname = u.hostname.slice(4);
  return u.href;
}

/**
 * 학교 첫 화면 열기. NEIS 에 적힌 주소가 조금 틀린 경우를 바로잡아 다시 시도한다(인증서 검사는 그대로).
 *  - http 를 막아 둔 학교(대구 등) → https
 *  - www.ndg.dge.es.kr 처럼 www 가 인증서에 없는 학교 → ndg.dge.es.kr
 */
async function openHomepage(session, start) {
  const tries = [start];
  if (start.startsWith("http://")) tries.push(start.replace(/^http:/, "https:"));
  for (const t of [...tries]) {
    const bare = withoutWww(t);
    if (bare) tries.push(bare);
  }
  let lastError;
  for (const url of tries) {
    try {
      return await session.get(url, { followScript: true });
    } catch (e) {
      lastError = e;
      // 리다이렉트 도중 www 주소에서 인증서 이름 오류가 나는 경우: 그 주소에서 www 를 떼어 본다
      const bare = e.code === "ERR_TLS_CERT_ALTNAME_INVALID" && e.url ? withoutWww(e.url) : null;
      if (bare && !tries.includes(bare)) tries.push(bare);
    }
  }
  throw lastError;
}

/**
 * 운영자가 게시판 주소를 직접 붙여 넣은 경우: 주소 → { platform, config }. 모르는 형식이면 null.
 * (가정통신문 게시판 이름이 "알림마당" 처럼 달라서 자동으로 못 찾는 학교용)
 */
export function boardFromUrl(url) {
  for (const p of Object.values(PLATFORMS)) {
    const config = p.configFromUrl?.(url);
    if (config) return { platform: p.id, config };
  }
  return null;
}

/**
 * 학교 홈페이지를 열어 게시판 시스템과 가정통신문 게시판 후보를 찾는다.
 * candidates: 이름에 "가정통신"이 들어간 게시판(추천 순), boards: 메뉴에 있는 게시판 전부(직접 고르기용)
 * @returns {Promise<{homepage:string, finalUrl:string, platform:string|null, candidates:object[], boards:object[]}>}
 */
export async function detect(homepage) {
  const session = createSession();
  const start = normalizeHomepage(homepage);
  const page = await openHomepage(session, start);
  // 누리집은 / 가 짧은 이동 페이지이고 실제 첫 화면은 /main.do
  // 한 서버에 여러 학교가 있는 곳(school.use.go.kr/학교 등)은 서버 맨 앞이 아니라 학교 폴더 안의 main.do 를 본다
  if (!Object.values(PLATFORMS).some((p) => p.matches(page.text))) {
    const u = new URL(page.url);
    const first = u.pathname.split("/")[1];
    const guess = first && !first.includes(".") ? `/${first}/main.do` : "/main.do";
    try {
      const main = await session.get(new URL(guess, u).href, { followScript: true });
      if (main.status === 200 && Object.values(PLATFORMS).some((p) => p.matches(main.text))) page = main;
    } catch {
      /* 그대로 진행 */
    }
  }
  for (const p of Object.values(PLATFORMS)) {
    if (p.matches(page.text)) {
      let candidates = p.discover(page.text, page.url);
      let lockedNote = null;
      // 광주 새 누리집처럼 메뉴 주소를 서버에 물어봐야 하는 경우 (서버가 허락한 메뉴만 씀)
      if (!candidates.length && p.checkLockedMenus) {
        const { boards, locked } = await p.checkLockedMenus(session, page.text, page.url);
        candidates = rankNoticeBoards(boards);
        if (!candidates.length && locked.length) lockedNote = p.lockedNote(locked[0]);
      }
      return {
        homepage: start,
        finalUrl: page.url,
        platform: p.id,
        candidates,
        boards: p.listBoards ? p.listBoards(page.text, page.url) : [],
        // 후보가 없을 때 운영자에게 보여 줄 까닭 (예: 로그인해야 열리는 메뉴)
        note: !candidates.length
          ? (lockedNote ?? p.diagnose?.(page.text, page.url) ?? null)
          : candidates[0].score < WEAK_SCORE
            ? `학교 자체 가정통신문 게시판을 못 찾아 "${candidates[0].label}" 을(를) 골랐어요. 교육청 공통·돌봄 게시판일 수 있으니 확인해 주세요.`
            : null,
      };
    }
  }
  return { homepage: start, finalUrl: page.url, platform: null, candidates: [], boards: [], note: unsupportedNote(page) };
}

/** 지원하지 않는 홈페이지일 때 알 수 있는 만큼 까닭을 적는다 */
function unsupportedNote(page) {
  if (/\.php(\?|$)/.test(new URL(page.url).pathname)) return "업체가 학교마다 따로 만든 PHP 홈페이지예요. 아직 이 형식은 읽지 못해요.";
  if (page.status >= 400) return `홈페이지가 응답하지 않아요(${page.status}).`;
  return null;
}

/**
 * 게시판의 최신 글. 제목의 [말머리] 를 category 로 나눠 주고, 제외 단어에 걸린 글은 notify:false 로 표시한다.
 * @param {{platform:string, config:object, excludeKeywords?:string[]}} board
 */
export async function fetchBoard(board) {
  const p = PLATFORMS[board.platform];
  if (!p) throw new Error(`지원하지 않는 게시판 시스템: ${board.platform}`);
  const session = createSession();
  const { method, posts } = await p.fetchPosts(session, board.config);
  return {
    method,
    posts: posts.map((post) => ({
      ...post,
      category: splitCategory(post.title).category,
      notify: !isExcluded(post.title, board.excludeKeywords),
    })),
  };
}

/** 글 하나의 상세(작성일, 전체 제목, 첨부파일). post 는 fetchBoard 가 돌려준 글 */
export async function fetchPostDetail(board, post) {
  const p = PLATFORMS[board.platform];
  if (!p) throw new Error(`지원하지 않는 게시판 시스템: ${board.platform}`);
  return p.fetchDetail(createSession(), board.config, post);
}
