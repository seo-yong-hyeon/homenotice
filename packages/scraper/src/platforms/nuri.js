// 학교통합누리집(boardCnts) 게시판
// 확인된 지역: 강원(RSS 있음), 대전·충남(RSS 없음 → 목록 화면을 읽음)
//
// 게시판 하나는 { host, boardId, menuId, sysId } 로 정해진다.
//   목록: {host}/boardCnts/list.do?boardID=..&m=..&s=..
//   RSS : {host}/{sysId}/{menuId}/board/{boardId}/rss.do
//   상세: {host}/boardCnts/view.do?boardID=..&boardSeq=..&lev=0&m=..&s=..
import * as cheerio from "cheerio";
import { cleanTitle, parseDate, isNoAccessPage, isEmptyBoard } from "../text.js";

export const id = "nuri";
export const label = "학교통합누리집";

/** 이 홈페이지가 누리집인가 */
export function matches(html) {
  return html.includes("boardCnts/list.do");
}

/** 게시판 목록 주소(boardCnts/list.do?boardID=..&m=..&s=..) → 게시판 설정. 아니면 null */
export function configFromUrl(url) {
  let u;
  try {
    u = new URL(String(url).replace(/&amp;/g, "&"));
  } catch {
    return null;
  }
  if (!u.pathname.includes("/boardCnts/")) return null;
  const boardId = u.searchParams.get("boardID");
  const menuId = u.searchParams.get("m");
  const sysId = u.searchParams.get("s");
  return boardId && menuId && sysId ? { host: u.origin, boardId, menuId, sysId } : null;
}

/**
 * 첫 화면 메뉴에 있는 이 학교의 게시판 전부 (운영자가 직접 고를 때 보여 줄 목록).
 * 다른 사이트(교육청 등) 게시판은 뺀다.
 * @returns {{config:{host,boardId,menuId,sysId}, label:string}[]}
 */
export function listBoards(html, pageUrl) {
  const $ = cheerio.load(html);
  const host = new URL(pageUrl).origin;
  const boards = new Map();
  let sysId = null;
  $("a[href*='boardCnts/list.do']").each((_, el) => {
    const a = $(el);
    const config = configFromUrl(new URL((a.attr("href") || "").replace(/&amp;/g, "&"), host).href);
    if (!config) return;
    const label = cleanTitle(a.text() || a.attr("title") || a.find("img").attr("alt") || "");
    const prev = boards.get(config.boardId);
    const better = !prev || (!prev.label && label) || (label.includes("가정통신") && !prev.label.includes("가정통신"));
    if (better) boards.set(config.boardId, { config, label });
  });
  // 가장 많이 나온 s 값이 이 학교의 것 (교육청 공유 게시판은 s 가 다르다)
  const count = {};
  for (const b of boards.values()) count[b.config.sysId] = (count[b.config.sysId] || 0) + 1;
  sysId = Object.entries(count).sort((a, b) => b[1] - a[1])[0]?.[0];
  return [...boards.values()].filter((b) => b.config.sysId === sysId);
}

/**
 * 첫 화면 메뉴에서 가정통신문 게시판 후보를 찾는다. 점수가 높은 순서.
 * @returns {{config:{host,boardId,menuId,sysId}, label:string, score:number}[]}
 */
export function discover(html, pageUrl) {
  return listBoards(html, pageUrl)
    .filter((b) => b.label.includes("가정통신"))
    .map((b) => {
      let score = 1;
      if (b.label === "가정통신문") score += 2;
      if (/교육청|교육지원청/.test(b.label)) score -= 2;
      return { ...b, score };
    })
    .sort((a, b) => b.score - a.score);
}

export const boardUrl = (c) =>
  `${c.host}/boardCnts/list.do?boardID=${c.boardId}&m=${c.menuId}&s=${c.sysId}`;
const listUrl = (c) => `${c.host}/boardCnts/list.do?boardID=${c.boardId}&m=${c.menuId}&s=${c.sysId}`;
const rssUrl = (c) => `${c.host}/${c.sysId}/${c.menuId}/board/${c.boardId}/rss.do`;
export const viewUrl = (c, seq) => `${c.host}/boardCnts/view.do?boardID=${c.boardId}&boardSeq=${seq}&lev=0&m=${c.menuId}&s=${c.sysId}`;

/** RSS 본문 → 글 목록 (작성일은 RSS에 없음) */
export function parseRss(xml, config) {
  const $ = cheerio.load(xml, { xml: true });
  const posts = [];
  $("item").each((_, el) => {
    const link = $(el).find("link").text().trim() || $(el).find("guid").text().trim();
    const seq = /boardSeq=(\d+)/.exec(link)?.[1];
    if (!seq) return;
    posts.push({ externalId: seq, title: cleanTitle($(el).find("title").text()), url: viewUrl(config, seq), postedAt: null });
  });
  return posts;
}

/**
 * 목록 화면에 들어 있는 goView(...) 함수 정의를 읽어, 인자 순서와 상세 주소 만드는 법을 알아낸다.
 * 누리집도 지역마다 버전이 달라서(예: 충남은 goView(boardID, viewBoardID, boardSeq, ...) 이고 주소도 updateCnt.do)
 * 함수 정의를 그대로 따라 하는 것이 가장 안전하다.
 */
export function parseGoView(html) {
  const m = /function\s+goView\s*\(([^)]*)\)\s*\{([\s\S]{0,1500}?)var\s+url\s*=\s*([^;]+);/.exec(html);
  if (!m) return null;
  const params = m[1].split(",").map((s) => s.trim());
  const expr = m[3];
  const seqIndex = params.findIndex((p) => /boardseq$/i.test(p));
  const boardIndex = params.findIndex((p) => /^reqboardid$/i.test(p));
  if (seqIndex < 0) return null;
  const tokens = [...expr.matchAll(/'([^']*)'|"([^"]*)"|([A-Za-z_$][\w$]*)/g)];
  const build = (args) =>
    tokens
      .map((t) => (t[3] !== undefined ? (params.includes(t[3]) ? args[params.indexOf(t[3])] ?? "" : "") : t[1] ?? t[2]))
      .join("");
  return { params, seqIndex, boardIndex: boardIndex < 0 ? 0 : boardIndex, build };
}

const quotedArgs = (onclick) => [...String(onclick).matchAll(/'([^']*)'/g)].map((m) => m[1].trim());

/** 목록 화면 HTML → 글 목록 */
export function parseList(html, config) {
  const $ = cheerio.load(html);
  const gv = parseGoView(html) || { seqIndex: 1, boardIndex: 0, build: null };
  const posts = [];
  const seen = new Set();
  $("a[onclick*='goView(']").each((_, el) => {
    const a = $(el);
    const args = quotedArgs(a.attr("onclick"));
    const seq = args[gv.seqIndex];
    if (!/^\d+$/.test(seq || "") || args[gv.boardIndex] !== String(config.boardId) || seen.has(seq)) return;
    const row = a.closest("tr");
    if (!row.length) return; // 이전글/다음글 같은 표 밖의 링크는 제외
    seen.add(seq);
    const cells = row.find("td").toArray().map((td) => $(td).text().trim());
    const date = cells.map(parseDate).find(Boolean) || null;
    // 일반적인 view.do 는 깔끔한 주소로, 그 밖의 버전(updateCnt.do 등)은 함수가 만드는 주소 그대로
    const path = gv.build ? gv.build(args) : "";
    const url = path && !path.includes("/boardCnts/view.do") ? new URL(path, config.host).href : viewUrl(config, seq);
    posts.push({
      externalId: seq,
      title: cleanTitle(a.attr("title") || a.text()),
      url,
      postedAt: date,
      pinned: /공지/.test(cells[0] || ""),
    });
  });
  return posts;
}

/** 상세 화면 HTML → 작성일, 전체 제목, 첨부파일 (새 버전: infoBox / 옛 버전: dt·dd + 표) */
export function parseView(html, config) {
  const $ = cheerio.load(html);
  let postedAt = null;
  $(".infoBox li").each((_, li) => {
    if ($(li).find("strong").text().includes("작성일")) postedAt = parseDate($(li).text());
  });
  $("dt").each((_, dt) => {
    if (!postedAt && $(dt).text().includes("작성일")) postedAt = parseDate($(dt).next("dd").text());
  });
  // 인천 누리집: <th>작성일</th><td>2026-12-04</td>
  $("th").each((_, th) => {
    if (!postedAt && /^(작성일|등록일)$/.test($(th).text().trim())) postedAt = parseDate($(th).next("td").text());
  });
  postedAt ||= parseDate($("input[name='regDate']").attr("value"));

  let title = cleanTitle($("h1.tit").clone().children("strong").remove().end().text()) || cleanTitle($("h3.bbsTitle").first().text());
  if (!title) {
    $("th").each((_, th) => {
      if (!title && $(th).text().trim() === "제목") title = cleanTitle($(th).next("td").text());
    });
  }

  const attachments = [];
  const seen = new Set();
  $("a").each((_, a) => {
    const href = $(a).attr("href") || "";
    let url = null;
    if (href.includes("fileDown.do")) url = new URL(href.replace(/&amp;/g, "&"), config.host).href;
    else {
      const seq = /goFileDown\(\s*'([^']+)'/.exec(href + ($(a).attr("onclick") || ""))?.[1];
      if (seq) url = `${config.host}/boardCnts/fileDown.do?fileSeq=${seq}`;
    }
    const name = cleanTitle($(a).text());
    if (url && name && !seen.has(url)) {
      seen.add(url);
      attachments.push({ name, url });
    }
  });
  return { postedAt, title: title || null, attachments };
}

/**
 * 게시판의 최신 글을 읽는다. RSS가 되면 RSS(학교가 쓴 글만 나옴), 아니면 목록 화면.
 * config.rss === false 이면 RSS를 건너뛴다.
 * @returns {Promise<{method:'rss'|'list', posts:object[]}>}
 */
export async function fetchPosts(session, config) {
  if (config.rss !== false) {
    try {
      const r = await session.get(rssUrl(config));
      if (r.status === 200 && r.text.includes("<rss")) {
        const posts = parseRss(r.text, config);
        // RSS 가 비어 있으면(강원 간성초의 교육청 게시판 등) 목록 화면으로 한 번 더 확인
        if (posts.length) return { method: "rss", posts };
      }
    } catch {
      /* RSS 실패 → 목록으로 */
    }
  }
  const r = await session.get(listUrl(config));
  if (r.status !== 200) throw new Error(`목록 화면 응답 ${r.status}`);
  const posts = parseList(r.text, config);
  if (!posts.length && isEmptyBoard(r.text)) return { method: "list", posts: [] };
  if (!posts.length) throw new Error("목록에서 글을 하나도 찾지 못했어요 (홈페이지 구조가 바뀌었을 수 있어요)");
  return { method: "list", posts };
}

/** 글 하나의 상세 정보. post 는 fetchPosts 가 돌려준 글({externalId, url}) */
export async function fetchDetail(session, config, post) {
  const r = await session.get(post.url || viewUrl(config, post.externalId));
  if (r.status !== 200) throw new Error(`상세 화면 응답 ${r.status}`);
  // 인천 일부 학교: 목록은 공개인데 글은 "읽기 권한이 없습니다" → 상세는 비우고 목록 정보를 쓰게 한다
  if (isNoAccessPage(r.text)) return { postedAt: null, title: null, attachments: [], loginRequired: true };
  return parseView(r.text, config);
}
