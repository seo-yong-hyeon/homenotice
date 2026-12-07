// 울산·전북·충북 메뉴코드형 학교 홈페이지(/{학교}/M010302/) 읽기 검사. fixtures 는 2026-12-06 저장.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as usm from "../src/platforms/usm.js";
import * as egov from "../src/platforms/egov.js";
import * as seoul from "../src/platforms/seoul.js";
import { boardFromUrl } from "../src/index.js";

const fx = (name) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8");

const cases = [
  {
    name: "울산 가온중",
    file: "ulsan-gaon",
    page: "https://school.use.go.kr/usgm-m/M01/",
    config: { host: "https://school.use.go.kr", site: "usgm-m", menu: "M010302" },
    first: { externalId: "3510096", postedAt: "2026-03-27", pinned: true },
  },
  {
    name: "전북 계남중",
    file: "jeonbuk-gyenam",
    page: "https://school.jbedu.kr/gyenam/",
    config: { host: "https://school.jbedu.kr", site: "gyenam", menu: "M010306" },
    first: { externalId: "7007809", title: "지방교육재정 개편 결과와 향후 대응 방향", postedAt: "2026-12-06", pinned: false },
  },
  {
    name: "충북 각리중",
    file: "chungbuk-gakri",
    page: "https://school.cbe.go.kr/gakri-m/M01",
    config: { host: "https://school.cbe.go.kr", site: "gakri-m", menu: "M010602" },
    first: { externalId: "5875050", postedAt: "2026-11-04", pinned: true },
  },
];

for (const c of cases) {
  test(`${c.name}: 메뉴코드형으로 알아보고 가정통신문 메뉴를 찾는다`, () => {
    const html = fx(`${c.file}-main.html`);
    assert.ok(usm.matches(html));
    assert.ok(!seoul.matches(html));
    const [best] = usm.discover(html, c.page);
    assert.deepEqual(best.config, c.config);
    assert.equal(best.label, "가정통신문");
  });

  test(`${c.name}: 목록에서 글과 작성일(두 자리 연도)을 읽는다`, () => {
    const posts = usm.parseList(fx(`${c.file}-list.html`), c.config);
    assert.ok(posts.length >= 10);
    assert.ok(posts.every((p) => /^\d+$/.test(p.externalId) && p.title && /^20\d{2}-\d{2}-\d{2}$/.test(p.postedAt)));
    for (const [k, v] of Object.entries(c.first)) assert.equal(posts[0][k], v, k);
    assert.equal(posts[0].url, `${c.config.host}/${c.config.site}/${c.config.menu}/view/${posts[0].externalId}`);
  });
}

test("충북 각리중: 교육청 배너의 selectNttList 링크 때문에 전자정부형으로 잘못 알아보지 않는다", () => {
  const html = fx("chungbuk-gakri-main.html");
  assert.ok(html.includes("www.cbe.go.kr/cbe/na/ntt/selectNttList.do"));
  assert.ok(!egov.matches(html));
});

test("상세: 작성일·제목·첨부파일 (다운로드/문서보기 버튼은 빼고 파일 이름만)", () => {
  const u = usm.parseView(fx("ulsan-gaon-view.html"), cases[0].config);
  assert.equal(u.postedAt, "2026-03-27");
  assert.equal(u.title, "2026학년도 교외체험학습 및 출결 안내 가정통신문");
  assert.deepEqual(u.attachments, [
    {
      name: "2026학년도 교외체험학습 및 출결 안내 가정통신문.hwp",
      url: "https://school.use.go.kr/_cmm/fileDownload/usgm-m/M010302/66c00cd37e125bd1199d402ec4a95750",
    },
  ]);
  const j = usm.parseView(fx("jeonbuk-gyenam-view.html"), cases[1].config);
  assert.equal(j.postedAt, "2026-12-06");
  assert.deepEqual(j.attachments.map((a) => a.name), ["[붙임] 교부금법 개정에 따른 2차 가정통신문.hwpx"]);
  const b = usm.parseView(fx("chungbuk-gakri-view.html"), cases[2].config);
  assert.equal(b.postedAt, "2026-11-17");
  assert.equal(b.attachments.length, 1);
});

test("두 자리 연도 날짜", () => {
  assert.equal(usm.parseShortDate("26.12.04"), "2026-12-04");
  assert.equal(usm.parseShortDate(" 2026.1.5 "), "2026-01-05");
  assert.equal(usm.parseShortDate("조회 203"), null);
});

test("게시판 주소를 직접 붙여 넣으면 메뉴코드형으로 알아본다", () => {
  assert.deepEqual(boardFromUrl("https://school.use.go.kr/usgm-m/M010302/"), { platform: "usm", config: cases[0].config });
  assert.deepEqual(boardFromUrl("https://school.jbedu.kr/gyenam/M010306/view/7007809").config, cases[1].config);
  assert.deepEqual(boardFromUrl("https://school.cbe.go.kr/gakri-m/M010602/list").config, cases[2].config);
  assert.equal(usm.configFromUrl("https://school.use.go.kr/usgm-m/M01/"), null, "첫 화면 주소(M01)는 게시판이 아님");
});

test("울산 남목고: 글이 없는 게시판은 오류가 아니라 빈 목록", async () => {
  const html = fx("ulsan-nammok-list-empty.html");
  const config = { host: "https://school.use.go.kr", site: "nammok-h", menu: "M010304" };
  assert.deepEqual(usm.parseList(html, config), []);
  const session = { get: async (url) => ({ status: 200, url, text: html }) };
  assert.deepEqual(await usm.fetchPosts(session, config), { method: "list", posts: [] });
  // 게시판이 아닌 화면은 여전히 오류
  const notBoard = { get: async (url) => ({ status: 200, url, text: "<html><body>학교 소개</body></html>" }) };
  await assert.rejects(usm.fetchPosts(notBoard, config), /찾지 못했어요/);
});

test("전북 가천초: 영문 메뉴 코드(MABAEBC)와 index.do / view/번호.do 주소", () => {
  const [best] = usm.discover(fx("jeonbuk-kacheon-main.html"), "https://school.jbedu.kr/kacheon/index.do");
  assert.deepEqual(best.config, { host: "https://school.jbedu.kr", site: "kacheon", menu: "MABAEBC" });
  const posts = usm.parseList(fx("jeonbuk-kacheon-list.html"), best.config);
  assert.ok(posts.length >= 10);
  assert.equal(posts[0].url, "https://school.jbedu.kr/kacheon/MABAEBC/view/7007809.do");
  assert.ok(posts.every((p) => p.postedAt));
  assert.deepEqual(boardFromUrl("https://school.jbedu.kr/kacheon/MABAEBC/index.do").config, best.config);
});
