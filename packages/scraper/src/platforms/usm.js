// 메뉴코드형 학교 홈페이지 (/{학교}/M010302/ , 화면 CSS 이름이 usm-)
// 확인된 지역: 울산(school.use.go.kr), 전북(school.jbedu.kr), 충북(school.cbe.go.kr)
//
// 게시판 하나는 { host, site, menu } 로 정해진다.
//   목록: {host}/{site}/{menu}/          (예: /usgm-m/M010302/)
//   상세: {host}/{site}/{menu}/view/{번호}
// 작성일이 "26.12.04" 처럼 두 자리 연도로 나온다.
import * as cheerio from "cheerio";
import { cleanTitle, parseDate, isEmptyBoard } from "../text.js";
import { rankNoticeBoards, isNoticeLabel } from "../rank.js";

export const id = "usm";
export const label = "울산·전북·충북 학교 홈페이지";

// 메뉴 코드는 숫자(M010302) 또는 영문(MABAEBC, 전북 일부)이고, 주소 끝에 index.do 가 붙는 학교도 있다
const MENU_HREF = /href=["'](?:https?:\/\/[^/"']+)?\/[\w-]+\/M[0-9A-Z]{2,}\/?(?:index\.do)?["']/;
const MENU_PATH = /^\/([\w-]+)\/(M[0-9A-Z]{4,})\/?(?:index\.do)?$/;

/** 이 홈페이지가 메뉴코드형인가 */
export function matches(html) {
  return MENU_HREF.test(html) && /class=["'][^"']*\busm-/.test(html);
}

/** 게시판 목록(또는 상세) 주소 → 게시판 설정. 아니면 null */
export function configFromUrl(url) {
  let u;
  try {
    u = new URL(String(url).replace(/&amp;/g, "&"));
  } catch {
    return null;
  }
  const m = /^\/([\w-]+)\/(M[0-9A-Z]{4,})(?:\/(?:index\.do|list(?:\.do)?|view\/\d+(?:\.do)?)?)?\/?$/.exec(u.pathname);
  return m ? { host: u.origin, site: m[1], menu: m[2] } : null;
}

export const boardUrl = (c) => `${c.host}/${c.site}/${c.menu}/`;
export const viewUrl = (c, no) => `${c.host}/${c.site}/${c.menu}/view/${no}`;

/** "26.12.04" / "2026.12.04" → "2026-12-04" */
export function parseShortDate(s) {
  const full = parseDate(s);
  if (full) return full;
  const m = /(?:^|[^\d])(\d{2})\.(\d{1,2})\.(\d{1,2})(?!\d)/.exec(String(s ?? ""));
  return m ? `20${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}` : null;
}

/**
 * 첫 화면 메뉴에 있는 메뉴 전부 (메뉴만 봐서는 게시판인지 알 수 없어 전부 돌려준다).
 * @returns {{config:{host,site,menu}, label:string, path:string[]}[]}
 */
export function listBoards(html, pageUrl) {
  const $ = cheerio.load(html);
  const page = new URL(pageUrl);
  const site = page.pathname.split("/")[1];
  const menus = new Map();
  $("a[href]").each((_, el) => {
    const a = $(el);
    let target;
    try {
      target = new URL(a.attr("href") || "", page);
    } catch {
      return;
    }
    const m = target.origin === page.origin ? MENU_PATH.exec(target.pathname) : null;
    if (!m || (site && m[1] !== site)) return;
    const label = cleanTitle(a.text() || a.attr("title") || "");
    const path = a
      .parents("li")
      .slice(1)
      .toArray()
      .map((li) => cleanTitle($(li).children("a").first().text()))
      .filter(Boolean)
      .reverse();
    const prev = menus.get(m[2]);
    const better = !prev || (!prev.label && label) || (isNoticeLabel(label) && !isNoticeLabel(prev.label));
    if (better) menus.set(m[2], { config: { host: page.origin, site: m[1], menu: m[2] }, label, path });
  });
  return [...menus.values()].filter((b) => b.label);
}

/** 가정통신문 게시판 후보. 점수가 높은 순서(같으면 메뉴 순서). 점수 규칙은 rank.js */
export function discover(html, pageUrl) {
  return rankNoticeBoards(listBoards(html, pageUrl));
}

/** 목록 화면 HTML → 글 목록 */
export function parseList(html, config) {
  const $ = cheerio.load(html);
  const posts = [];
  const seen = new Set();
  $("tbody tr").each((_, tr) => {
    const row = $(tr);
    const a = row.find("a[href*='/view/']").first();
    const no = /\/view\/(\d+)/.exec(a.attr("href") || "")?.[1];
    if (!no || seen.has(no)) return;
    seen.add(no);
    const dateCell = row.find("td.tch-dte").text();
    const cells = row.find("td").toArray().map((td) => $(td).text().replace(/\s+/g, " ").trim());
    posts.push({
      externalId: no,
      title: cleanTitle(a.text()),
      // 학교가 쓰는 주소 모양 그대로(…/view/123 또는 …/view/123.do)
      url: new URL((a.attr("href") || "").replace(/\?$/, ""), config.host).href,
      postedAt: parseShortDate(dateCell) || cells.map(parseShortDate).find(Boolean) || null,
      pinned: row.hasClass("tch-ann") || /공지/.test(cells[0] || ""),
    });
  });
  return posts;
}

/** 상세 화면 HTML → 작성일, 전체 제목, 첨부파일 */
export function parseView(html, config) {
  const $ = cheerio.load(html);
  const title = cleanTitle($("th.tch-tit").first().text()) || null;
  const postedAt = parseShortDate($("td.tch-dte").first().text());
  const attachments = [];
  const seen = new Set();
  $(".filename a[href], td.tch-fil a[href*='fileDownload']").each((_, el) => {
    const href = $(el).attr("href") || "";
    const name = cleanTitle($(el).text());
    if (!name || /^다운로드$|^문서보기$/.test(name) || !href.includes("fileDownload")) return;
    const url = new URL(href, config.host).href;
    if (seen.has(url)) return;
    seen.add(url);
    attachments.push({ name, url });
  });
  return { postedAt, title, attachments };
}

/**
 * 게시판의 최신 글(첫 페이지)을 읽는다. (RSS 도 있지만 본문이 통째로 들어 있어 목록 화면보다 5배 무겁다)
 * @returns {Promise<{method:'list', posts:object[]}>}
 */
export async function fetchPosts(session, config) {
  const r = await session.get(boardUrl(config));
  if (r.status !== 200) throw new Error(`목록 화면 응답 ${r.status}`);
  const posts = parseList(r.text, config);
  if (!posts.length && isEmptyBoard(r.text)) return { method: "list", posts: [] };
  if (!posts.length) throw new Error("목록에서 글을 하나도 찾지 못했어요 (게시판이 아니거나 홈페이지 구조가 바뀌었을 수 있어요)");
  return { method: "list", posts };
}

/** 글 하나의 상세 정보 */
export async function fetchDetail(session, config, post) {
  const r = await session.get(post.url || viewUrl(config, post.externalId));
  if (r.status !== 200) throw new Error(`상세 화면 응답 ${r.status}`);
  return parseView(r.text, config);
}
