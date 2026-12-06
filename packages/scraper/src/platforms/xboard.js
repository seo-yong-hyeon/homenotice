// 광주 일부 학교의 PHP 홈페이지 (main/main.php, 게시판 xhomenews/board.php · xboard/board.php)
// 확인된 학교: 광주 광산중(gwangsan.jge.ms.kr)
//
// 게시판 하나는 { host, path, tbnum } 로 정해진다.
//   목록: {host}{path}?tbnum=1          path 는 /xhomenews/board.php(가정통신문용) 또는 /xboard/board.php
//   상세: {host}{path}?mode=view&number=561&tbnum=1
// 가정통신문(xhomenews) 상세 화면에는 작성일이 없어서 목록의 날짜를 쓴다.
import * as cheerio from "cheerio";
import { cleanTitle, parseDate } from "../text.js";

export const id = "xboard";
export const label = "광주 PHP 학교 홈페이지";

/** 이 홈페이지가 xboard 형인가 */
export function matches(html) {
  return /href=["'][^"']*\/x(?:board|homenews)\/board\.php\?[^"']*tbnum=/.test(html);
}

/** 게시판 주소 → 설정. 아니면 null */
export function configFromUrl(url) {
  let u;
  try {
    u = new URL(String(url).replace(/&amp;/g, "&"));
  } catch {
    return null;
  }
  if (!/\/x(?:board|homenews)\/board\.php$/.test(u.pathname)) return null;
  const tbnum = u.searchParams.get("tbnum");
  return tbnum ? { host: u.origin, path: u.pathname, tbnum } : null;
}

export const boardUrl = (c) => `${c.host}${c.path}?tbnum=${c.tbnum}`;
export const viewUrl = (c, number) => `${c.host}${c.path}?mode=view&number=${number}&tbnum=${c.tbnum}`;

/** 첫 화면 메뉴의 게시판 전부 */
export function listBoards(html, pageUrl) {
  const $ = cheerio.load(html);
  const boards = new Map();
  $("a[href*='board.php?']").each((_, el) => {
    const a = $(el);
    const href = (a.attr("href") || "").replace(/&amp;/g, "&");
    if (/mode=(?!list)/.test(href)) return; // 글 보기·내려받기 링크는 제외
    let config;
    try {
      config = configFromUrl(new URL(href, pageUrl).href);
    } catch {
      return;
    }
    if (!config || config.host !== new URL(pageUrl).origin) return;
    const label = cleanTitle(a.text() || a.attr("title") || "");
    const key = `${config.path}?${config.tbnum}`;
    const prev = boards.get(key);
    if (!prev || (!prev.label && label)) boards.set(key, { config, label, path: [] });
  });
  return [...boards.values()].filter((b) => b.label);
}

/** 가정통신문 게시판 후보 (xhomenews 가 가정통신문 전용이라 먼저) */
export function discover(html, pageUrl) {
  return listBoards(html, pageUrl)
    .filter((b) => b.label.includes("가정통신"))
    .map((b, order) => {
      let score = 1;
      if (/^가정통신(문)?$/.test(b.label)) score += 2;
      if (b.config.path.includes("xhomenews")) score += 1;
      if (/교육청|교육지원청|공통/.test(b.label)) score -= 2;
      return { ...b, score, order };
    })
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .map(({ order, ...b }) => b);
}

/** 목록 HTML → 글 목록 (목록이 <ul><li> 인 곳과 <table> 인 곳이 있다) */
export function parseList(html, config) {
  const $ = cheerio.load(html);
  const posts = [];
  const seen = new Set();
  $("a[href*='mode=view']").each((_, el) => {
    const a = $(el);
    const href = (a.attr("href") || "").replace(/&amp;/g, "&");
    const number = /[?&]number=(\d+)/.exec(href)?.[1];
    const tbnum = /[?&]tbnum=(\d+)/.exec(href)?.[1];
    if (!number || tbnum !== String(config.tbnum) || seen.has(number)) return;
    const row = a.closest("tr").length ? a.closest("tr") : a.closest("li");
    if (!row.length) return;
    seen.add(number);
    const text = row.text().replace(/\s+/g, " ");
    posts.push({
      externalId: number,
      title: cleanTitle(a.text()),
      url: viewUrl(config, number),
      postedAt: parseDate(text),
      pinned: row.find("img[alt*='공지']").length > 0 || /^\s*공지/.test(row.children().first().text()),
    });
  });
  return posts;
}

/** 상세 HTML → 작성일(있으면), 제목, 첨부파일 */
export function parseView(html, config) {
  const $ = cheerio.load(html);
  const title = cleanTitle($(".new_board_view h4.title, .board_view h4.title").first().clone().children("p").remove().end().text()) || null;
  let postedAt = null;
  $(".v_info li, th").each((_, el) => {
    const label = $(el).is("th") ? $(el).text().trim() : $(el).children("span").first().text().trim();
    if (postedAt || !/^(작성일|등록일)$/.test(label)) return;
    postedAt = parseDate($(el).is("th") ? $(el).next("td").text() : $(el).text());
  });
  const attachments = [];
  const seen = new Set();
  $(".data_box a[href*='mode=downpost'], .view_file a[href*='mode=downpost']").each((_, el) => {
    const a = $(el);
    const name = cleanTitle(a.clone().children("span").remove().end().text());
    const url = new URL((a.attr("href") || "").replace(/&amp;/g, "&"), `${config.host}${config.path}`).href;
    if (!name || seen.has(url)) return;
    seen.add(url);
    attachments.push({ name, url });
  });
  return { postedAt, title, attachments };
}

export async function fetchPosts(session, config) {
  const r = await session.get(boardUrl(config));
  if (r.status !== 200) throw new Error(`목록 화면 응답 ${r.status}`);
  const posts = parseList(r.text, config);
  if (!posts.length) throw new Error("목록에서 글을 하나도 찾지 못했어요 (홈페이지 구조가 바뀌었을 수 있어요)");
  return { method: "list", posts };
}

export async function fetchDetail(session, config, post) {
  const r = await session.get(post.url || viewUrl(config, post.externalId));
  if (r.status !== 200) throw new Error(`상세 화면 응답 ${r.status}`);
  const detail = parseView(r.text, config);
  // 상세에 작성일이 없으면, 같은 화면 아래에 붙어 있는 목록에서 이 글의 날짜를 찾는다
  if (!detail.postedAt) detail.postedAt = parseList(r.text, config).find((p) => p.externalId === String(post.externalId))?.postedAt ?? null;
  return detail;
}
