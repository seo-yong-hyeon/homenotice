// 서울 학교 홈페이지 게시판 (/{메뉴번호}/subMenu.do + /dggb/module/board/…Ajax.do)
// 확인된 지역: 서울 (*.sen.es.kr, *.sen.ms.kr, *.sen.hs.kr)
//
// 서울 학교 홈페이지는 메뉴 주소가 /{메뉴번호}/subMenu.do 로 한 번 감싸져 있고,
// 그 화면이 자바스크립트로 게시판 목록을 따로 불러온다(POST selectBoardListAjax.do).
// 그래서 게시판 하나는 { host, menuNo } 만 저장하고, 읽을 때마다
//   1) 메뉴 화면을 열어 게시판 번호(bbsId)와 종류(bbsTyCode)를 알아낸 뒤 (같은 세션 쿠키가 필요)
//   2) 화면이 하는 것과 똑같이 목록/상세를 POST 로 요청한다.
// 학부모가 누를 "홈페이지 원문" 주소는 /{메뉴번호}/subMenu.do?bbsId=..&nttId=.. (브라우저에서 바로 그 글이 열림)
import * as cheerio from "cheerio";
import { cleanTitle, parseDate } from "../text.js";

export const id = "seoul";
export const label = "서울 학교 홈페이지";

const MENU_RE = /href=["']\/\d+\/subMenu\.do["']/;

/** 이 홈페이지가 서울형인가 (메뉴가 /{번호}/subMenu.do) */
export function matches(html) {
  return MENU_RE.test(html);
}

/** 메뉴 주소(…/71345/subMenu.do) → 게시판 설정. 아니면 null */
export function configFromUrl(url) {
  let u;
  try {
    u = new URL(String(url).replace(/&amp;/g, "&"));
  } catch {
    return null;
  }
  const m = /^\/(\d+)\/subMenu\.do$/.exec(u.pathname);
  return m ? { host: u.origin, menuNo: m[1] } : null;
}

export const boardUrl = (c) => `${c.host}/${c.menuNo}/subMenu.do`;
export const viewUrl = (c, bbsId, nttId) => `${c.host}/${c.menuNo}/subMenu.do?bbsId=${bbsId}&nttId=${nttId}`;

/**
 * 첫 화면 메뉴 전부 (서울형은 메뉴만 봐서는 게시판인지 알 수 없어 메뉴 전체를 돌려준다).
 * @returns {{config:{host,menuNo}, label:string, path:string[]}[]}
 */
export function listBoards(html, pageUrl) {
  const $ = cheerio.load(html);
  const page = new URL(pageUrl);
  const menus = new Map();
  $("a[href]").each((_, el) => {
    const a = $(el);
    const m = /^\/(\d+)\/subMenu\.do$/.exec(a.attr("href") || "");
    if (!m) return;
    const label = cleanTitle(a.text() || a.attr("title") || "");
    const path = a
      .parents("li")
      .slice(1)
      .toArray()
      .map((li) => cleanTitle($(li).children("a").first().text()))
      .filter(Boolean)
      .reverse();
    const prev = menus.get(m[1]);
    // 위 메뉴(예: "학교소식")가 첫 하위 메뉴와 같은 주소를 쓰는 경우가 있어, 가정통신 이름을 우선한다
    const better = !prev || (!prev.label && label) || (label.includes("가정통신") && !prev.label.includes("가정통신"));
    if (better) menus.set(m[1], { config: { host: page.origin, menuNo: m[1] }, label, path });
  });
  return [...menus.values()].filter((b) => b.label);
}

const SIDE_MENU = /돌봄|방과후|유치원|특수|급식|보건|도서|학급|동아리|늘봄|운동부/;

/** 가정통신문 메뉴 후보. 점수가 높은 순서(같으면 메뉴 순서) */
export function discover(html, pageUrl) {
  return listBoards(html, pageUrl)
    .filter((b) => b.label.includes("가정통신"))
    .map((b, order) => {
      let score = 1;
      if (/^가정통신(문)?$/.test(b.label)) score += 2;
      if (/교육청|교육지원청|공통/.test(b.label)) score -= 2;
      if (b.path.some((p) => SIDE_MENU.test(p)) || SIDE_MENU.test(b.label)) score -= 2;
      return { ...b, score, order };
    })
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .map(({ order, ...b }) => b);
}

/** 메뉴 화면 HTML → 게시판 폼 값 {bbsId, bbsTyCode, ...}. 게시판이 아니면 null */
export function parseBoardForm(html) {
  const $ = cheerio.load(html);
  const form = {};
  $("#boardFrm input[name]").each((_, el) => {
    form[$(el).attr("name")] = $(el).attr("value") ?? "";
  });
  return form.bbsId ? form : null;
}

/** 게시판 종류에 따라 목록/상세를 불러오는 주소가 다르다 (사진·동영상 게시판은 boardMltmd) */
function ajaxUrl(config, form, kind) {
  // 교육청 공유 게시판(sliv)의 상세는 selectBoardSenDetailAjax.do
  if (kind === "Detail" && form.bbsTyCode === "sliv") kind = "SenDetail";
  const mltmd = /^(image|vido)$/.test(form.bbsTyCode || "") ? "boardMltmd/" : "";
  return `${config.host}/dggb/module/board/${mltmd}selectBoard${kind}Ajax.do`;
}

/** 목록(POST 응답) HTML → 글 목록 */
export function parseList(html, config) {
  const $ = cheerio.load(html);
  const posts = [];
  const seen = new Set();
  $("tbody tr").each((_, tr) => {
    const row = $(tr);
    const a = row.find("a[onclick*='fnView('], a[onclick*='fnSenView(']").first();
    if (!a.length) return;
    const args = [...(a.attr("onclick") || "").matchAll(/'([^']*)'/g)].map((m) => m[1]);
    const [bbsId, nttId] = args.length >= 2 ? args : [null, args[0]];
    if (!/^\d+$/.test(nttId || "") || seen.has(nttId)) return;
    seen.add(nttId);
    const cells = row.find("td").toArray().map((td) => $(td).text().replace(/\s+/g, " ").trim());
    posts.push({
      externalId: nttId,
      title: cleanTitle(a.text()),
      url: viewUrl(config, bbsId || config.bbsId || "", nttId),
      postedAt: cells.map(parseDate).find(Boolean) || null,
      pinned: /공지/.test(cells[0] || "") || row.find("img[alt*='공지']").length > 0,
    });
  });
  return posts;
}

/** 상세(POST 응답) HTML → 작성일, 전체 제목, 첨부파일 */
export function parseView(html, config) {
  const $ = cheerio.load(html);
  let postedAt = null;
  let title = null;
  $("th").each((_, th) => {
    const t = $(th).text().trim();
    if (!postedAt && /^(등록일|작성일)$/.test(t)) postedAt = parseDate($(th).next("td").text());
    if (!title && t === "제목") title = cleanTitle($(th).next("td").text());
  });
  // 첨부파일은 스크립트 안에 serverFileObj["name"] = ".."; … ["atchFileId"] = ".."; ["fileSn"] = ".."; 로 들어 있다
  const attachments = [];
  const seen = new Set();
  const js = $("script").toArray().map((s) => $(s).html() || "").join("\n");
  for (const block of js.split(/new Object\(\)/).slice(1)) {
    const get = (k) => new RegExp(`\\["${k}"\\]\\s*=\\s*"([^"]*)"`).exec(block)?.[1];
    const name = get("name");
    const atchFileId = get("atchFileId");
    const fileSn = get("fileSn") ?? "0";
    if (!name || !atchFileId) continue;
    const url = `${config.host}/dggb/board/boardFile/downFile.do?atchFileId=${atchFileId}&fileSn=${fileSn}`;
    if (seen.has(url)) continue;
    seen.add(url);
    attachments.push({ name: cleanTitle(name), url });
  }
  return { postedAt, title, attachments };
}

/** 메뉴 화면을 열어 게시판 폼 값을 얻는다 (세션 쿠키도 이때 생긴다) */
async function openBoard(session, config) {
  const r = await session.get(boardUrl(config));
  if (/authReadError|loginForm|login\.do/i.test(r.url)) throw new Error("회원만 볼 수 있는 게시판이에요 (학교에 공개 여부를 문의해야 해요)");
  if (r.status !== 200) throw new Error(`메뉴 화면 응답 ${r.status}`);
  const form = parseBoardForm(r.text);
  if (!form) throw new Error("이 메뉴는 게시판이 아니에요");
  return form;
}

/**
 * 게시판의 최신 글(첫 페이지)을 읽는다.
 * @returns {Promise<{method:'list', posts:object[]}>}
 */
export async function fetchPosts(session, config) {
  const form = await openBoard(session, config);
  const r = await session.post(ajaxUrl(config, form, "List"), { ...form, pageIndex: "1" });
  if (r.status !== 200) throw new Error(`목록 응답 ${r.status}`);
  const posts = parseList(r.text, { ...config, bbsId: form.bbsId });
  if (!posts.length) throw new Error("목록에서 글을 하나도 찾지 못했어요 (홈페이지 구조가 바뀌었을 수 있어요)");
  return { method: "list", posts };
}

/** 글 하나의 상세 정보 */
export async function fetchDetail(session, config, post) {
  const form = await openBoard(session, config);
  const bbsId = (post.url && new URL(post.url).searchParams.get("bbsId")) || form.bbsId;
  const r = await session.post(ajaxUrl(config, form, "Detail"), { ...form, bbsId, nttId: post.externalId });
  if (r.status !== 200) throw new Error(`상세 응답 ${r.status}`);
  return parseView(r.text, config);
}
