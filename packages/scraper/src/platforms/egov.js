// 전자정부형 학교 홈페이지 게시판 (na/ntt/selectNttList.do)
// 확인된 지역: 부산, 대구, 경기, 경북, 제주 (세종·경남도 같은 주소 모양)
//
// 게시판 하나는 { host, site, mi, bbsId } 로 정해진다.
//   목록: {host}/{site}/na/ntt/selectNttList.do?mi=..&bbsId=..
//   상세: {host}/{site}/na/ntt/selectNttInfo.do?mi=..&bbsId=..&nttSn=..
// site 는 주소의 첫 칸(예: school.busanedu.net/p-namsan-m 의 p-namsan-m). 한 서버에 여러 학교가 함께 있다.
//
// 지역마다 화면 모양이 조금씩 다르다.
//   목록의 글 링크: 부산은 <a href="selectNttInfo.do?nttSn=..">, 나머지는 <a class="nttInfoBtn" data-id="..">
//   상세의 첨부파일: 링크(<a href>), RAONK/DEXT5 업로더(AddUploadedFile), xFreeUploader(fileAttachAddTxt),
//                   부산(data-path 속성), fn_fileDownload('키') 등 여러 방식
import * as cheerio from "cheerio";
import { cleanTitle, parseDate, isNoAccessPage, isEmptyBoard } from "../text.js";
import { rankNoticeBoards, isNoticeLabel } from "../rank.js";

export const id = "egov";
export const label = "전자정부형 학교 홈페이지";

/**
 * 이 홈페이지가 전자정부형인가.
 * 학교 자체 메뉴(href="/학교/na/ntt/…")만 센다. 충북 학교 화면의 교육청 배너(https://www.cbe.go.kr/…/selectNttList.do) 같은 바깥 링크는 제외.
 */
export function matches(html) {
  return /href=["']\/[^/"']+\/na\/ntt\/selectNttList\.do/.test(html) || MENU_ACCESS.test(html);
}

/** 광주 새 누리집: 메뉴가 주소 대신 menuAccessCheck('메뉴번호', '학교') 로 되어 있다 */
const MENU_ACCESS = /onclick=["']menuAccessCheck\(\s*'(\d+)'\s*,\s*'([\w-]+)'\s*\)/;

/**
 * menuAccessCheck 메뉴 가운데 가정통신문 같은 것을, 브라우저가 하는 것과 똑같이 서버에 물어본다
 * (POST /{학교}/mn/menu/menuAccess.do → {accessVal, menuUrl}).
 * 서버가 열어 준(Y) 메뉴만 게시판으로 쓰고, 막은(N) 메뉴는 locked 로 돌려준다. 막힌 주소로 직접 들어가지 않는다.
 * @returns {Promise<{boards:{config:object,label:string,path:string[]}[], locked:string[]}>}
 */
export async function checkLockedMenus(session, html, pageUrl) {
  const $ = cheerio.load(html);
  const origin = new URL(pageUrl).origin;
  const seen = new Set();
  const menus = [];
  $("a[onclick*='menuAccessCheck(']").each((_, el) => {
    const m = MENU_ACCESS.exec(`onclick="${$(el).attr("onclick")}"`);
    const label = menuText($(el).text());
    if (!m || !isNoticeLabel(label) || seen.has(m[1])) return;
    seen.add(m[1]);
    menus.push({ mi: m[1], site: m[2], label });
  });
  const boards = [];
  const locked = [];
  for (const menu of menus.slice(0, 3)) {
    try {
      const r = await session.post(`${origin}/${menu.site}/mn/menu/menuAccess.do`, { menuId: menu.mi });
      const data = JSON.parse(r.text);
      const access = JSON.parse(data.accessVal || '""');
      const config = configFromUrl(new URL(JSON.parse(data.menuUrl || '""'), origin).href);
      if (access === "Y" && config) boards.push({ config, label: menu.label, path: [] });
      else locked.push(menu.label);
    } catch {
      locked.push(menu.label);
    }
  }
  return { boards, locked };
}

/** 게시판 목록(또는 상세) 주소 → 게시판 설정. 아니면 null */
export function configFromUrl(url) {
  let u;
  try {
    u = new URL(String(url).replace(/&amp;/g, "&"));
  } catch {
    return null;
  }
  const m = /^\/([^/]+)\/na\/ntt\/selectNtt(?:List|Info)\.do$/.exec(u.pathname);
  if (!m) return null;
  const mi = u.searchParams.get("mi");
  const bbsId = u.searchParams.get("bbsId");
  return mi && bbsId ? { host: u.origin, site: m[1], mi, bbsId } : null;
}

export const boardUrl = (c) => `${c.host}/${c.site}/na/ntt/selectNttList.do?mi=${c.mi}&bbsId=${c.bbsId}`;
export const viewUrl = (c, sn) => `${c.host}/${c.site}/na/ntt/selectNttInfo.do?mi=${c.mi}&bbsId=${c.bbsId}&nttSn=${sn}`;

/** 메뉴 글자 정리: "가정통신문(새창열림)" → "가정통신문" */
/** 메뉴 글자 정리: "가정통신문(새창열림)", "가정통신문 더보기MORE"(전남 첫 화면의 더보기 버튼) → "가정통신문" */
const menuText = (s) =>
  cleanTitle(s)
    .replace(/\(?새\s*창\s*(열림)?\)?$/, "")
    .replace(/\s*(더\s*보기|MORE|more|\+)+\s*$/, "")
    .trim();

/**
 * 첫 화면 메뉴에 있는 이 학교의 게시판 전부 (운영자가 직접 고를 때 보여 줄 목록).
 * 교육청 등 다른 사이트로 가는 게시판은 뺀다. path 는 위 메뉴 이름들(예: ["초등돌봄교실"]).
 * @returns {{config:{host,site,mi,bbsId}, label:string, path:string[]}[]}
 */
export function listBoards(html, pageUrl) {
  const $ = cheerio.load(html);
  const page = new URL(pageUrl);
  const site = page.pathname.split("/")[1] || null;
  const boards = new Map();
  $("a[href*='selectNttList.do']").each((_, el) => {
    const a = $(el);
    let config;
    try {
      config = configFromUrl(new URL((a.attr("href") || "").replace(/&amp;/g, "&"), page).href);
    } catch {
      return;
    }
    if (!config || config.host !== page.origin) return;
    if (site && site !== "main.do" && config.site !== site) return;
    const label = menuText(a.text() || a.attr("title") || a.find("img").attr("alt") || "");
    // 위 메뉴 이름: 이 링크를 감싼 li 들의 첫 번째 링크 글자
    const path = a
      .parents("li")
      .slice(1)
      .toArray()
      .map((li) => menuText($(li).children("a").first().text()))
      .filter(Boolean)
      .reverse();
    const prev = boards.get(config.bbsId);
    const better = !prev || (!prev.label && label) || (isNoticeLabel(label) && !isNoticeLabel(prev.label));
    if (better) boards.set(config.bbsId, { config, label, path: prev?.path?.length ? prev.path : path });
  });
  return [...boards.values()];
}

/** 가정통신문 게시판 후보. 점수가 높은 순서(같으면 메뉴 순서). 점수 규칙은 rank.js */
export function discover(html, pageUrl) {
  return rankNoticeBoards(listBoards(html, pageUrl));
}

/**
 * 가정통신문 게시판을 못 찾았을 때 운영자에게 보여 줄 까닭. 모르면 null.
 * 광주 새 누리집은 메뉴가 주소 대신 menuAccessCheck('메뉴번호', '학교') 로 되어 있고, 서버가 허락해야 열린다.
 */
export function diagnose(html) {
  const $ = cheerio.load(html);
  const locked = $("a[onclick*='menuAccessCheck(']")
    .toArray()
    .map((a) => menuText($(a).text()))
    .filter(isNoticeLabel);
  return locked.length ? lockedNote(locked[0]) : null;
}

export const lockedNote = (label) =>
  `"${label}" 메뉴는 학교 홈페이지가 로그인한 회원에게만 열어 줘요. 학교에 공개 게시판으로 바꿀 수 있는지 문의해야 해요.`;

/** 목록 화면 HTML → 글 목록 */
export function parseList(html, config) {
  const $ = cheerio.load(html);
  const posts = [];
  const seen = new Set();
  $("tbody tr").each((_, tr) => {
    const row = $(tr);
    const a = row.find("a[href*='nttSn='], a.nttInfoBtn[data-id], a[data-id][onclick*='Ntt']").first();
    if (!a.length) return;
    const sn = /nttSn=(\d+)/.exec(a.attr("href") || "")?.[1] || a.attr("data-id");
    if (!/^\d+$/.test(sn || "") || seen.has(sn)) return;
    seen.add(sn);
    const cells = row.find("td").toArray().map((td) => $(td).text().replace(/\s+/g, " ").trim());
    const date = cells.map(parseDate).find(Boolean) || null;
    posts.push({
      externalId: sn,
      title: cleanTitle(a.text()),
      url: viewUrl(config, sn),
      postedAt: date,
      pinned: /공지/.test(cells[0] || "") || row.find("td.noti, .notice").length > 0,
    });
  });
  return posts;
}

/** 스크립트 안의 주석(// … , /* … *\/)을 지운다. 주석 처리된 옛 첨부파일 코드를 읽지 않으려고 */
function stripJsComments(js) {
  return js.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
}

/** 상세 화면 HTML → 작성일, 전체 제목, 첨부파일 */
export function parseView(html, config) {
  const $ = cheerio.load(html);
  const host = config.host;

  // 작성일: <li><strong>등록일</strong> 2026.11.30</li> 또는 <th>등록일</th><td>..</td>
  let postedAt = null;
  $("li").each((_, li) => {
    const label = $(li).children("strong, span, em").first().text().trim();
    if (!postedAt && /^(등록일|작성일)$/.test(label)) postedAt = parseDate($(li).text());
  });
  $("th").each((_, th) => {
    if (!postedAt && /^(등록일|작성일)$/.test($(th).text().trim())) postedAt = parseDate($(th).next("td").text());
  });

  let title = cleanTitle($(".bbs_ViewA h3, .bbs_ViewA h4").first().text());
  if (!title) title = cleanTitle($("th.title").first().text());
  if (!title) {
    $("th").each((_, th) => {
      if (!title && $(th).text().trim() === "제목") title = cleanTitle($(th).next("td").text());
    });
  }

  const attachments = [];
  const seen = new Set();
  const add = (name, path) => {
    // 경남·세종은 파일 이름 뒤에 "(다운로드 : 8회)" 가 붙어 있다
    name = cleanTitle(name || "").replace(/\s*\(\s*다운로드\s*:?\s*\d+\s*회?\s*\)\s*$/, "");
    if (!name || !path) return;
    let url;
    try {
      url = new URL(path.replace(/&amp;/g, "&"), host).href;
    } catch {
      return;
    }
    if (seen.has(url)) return;
    seen.add(url);
    attachments.push({ name, url });
  };

  // 1) 평범한 링크 (제주 등) / fn_fileDownload('키')
  $(".bbsV_atchmnfl a, .bbsV_file a, .file a, .fileimg a").each((_, el) => {
    const a = $(el);
    const href = a.attr("href") || "";
    const name = a.text();
    if (/미리\s*보기|바로\s*보기|다운로드\s*$/.test(name.trim()) && !/\.\w{2,4}\s*$/.test(name.trim())) return;
    const key = /fn_fileDownload\(\s*'([^']+)'/.exec(href + (a.attr("onclick") || ""))?.[1];
    if (key) add(name, `/common/nttFileDownload.do?fileKey=${key}`);
    else if (href && !/^javascript:|^#/.test(href)) add(name, href);
  });
  // 2) 부산: <li class="nttKuploadFile" data-nm=".." data-path="..">
  $("[data-nm][data-path]").each((_, el) => add($(el).attr("data-nm"), $(el).attr("data-path")));
  // 3) 업로더에 넣는 자바스크립트 (주석 처리된 줄은 무시)
  const scripts = $("script")
    .toArray()
    .map((s) => stripJsComments($(s).html() || ""))
    .join("\n");
  const q = `'([^']*)'|"([^"]*)"`;
  // DEXT5/RAONK: AddUploadedFile(키, 이름, 경로, 크기, ...)
  for (const m of scripts.matchAll(new RegExp(`AddUploadedFile\\(\\s*(?:${q})\\s*,\\s*(?:${q})\\s*,\\s*(?:${q})`, "g"))) {
    add(m[3] ?? m[4], m[5] ?? m[6]);
  }
  // xFreeUploader: fileAttachAddTxt(이름, 경로, ...)
  for (const m of scripts.matchAll(new RegExp(`fileAttachAddTxt\\(\\s*(?:${q})\\s*,\\s*(?:${q})`, "g"))) {
    add(m[1] ?? m[2], m[3] ?? m[4]);
  }
  return { postedAt, title: title || null, attachments };
}

/**
 * 게시판의 최신 글(첫 페이지만)을 읽는다.
 * @returns {Promise<{method:'list', posts:object[]}>}
 */
export async function fetchPosts(session, config) {
  const r = await session.get(boardUrl(config));
  if (r.status !== 200) throw new Error(`목록 화면 응답 ${r.status}`);
  const posts = parseList(r.text, config);
  if (!posts.length && isEmptyBoard(r.text)) return { method: "list", posts: [] };
  if (!posts.length) {
    if (/로그인|권한이 없/.test(r.text) && !/<tbody/.test(r.text)) throw new Error("회원만 볼 수 있는 게시판이에요");
    throw new Error("목록에서 글을 하나도 찾지 못했어요 (홈페이지 구조가 바뀌었을 수 있어요)");
  }
  return { method: "list", posts };
}

/** 글 하나의 상세 정보. post 는 fetchPosts 가 돌려준 글({externalId, url}) */
export async function fetchDetail(session, config, post) {
  const r = await session.get(post.url || viewUrl(config, post.externalId));
  if (r.status !== 200) throw new Error(`상세 화면 응답 ${r.status}`);
  if (isLoginPage(r.text)) return { postedAt: null, title: null, attachments: [], loginRequired: true };
  return parseView(r.text, config);
}

/**
 * 목록은 공개인데 글을 열면 통합 로그인으로 보내는 학교(광주)가 있다.
 * 이때 상세는 비워 두고 loginRequired 로 알린다(작성일은 목록의 것을 쓰면 된다).
 */
export function isLoginPage(html) {
  return isNoAccessPage(html);
}
