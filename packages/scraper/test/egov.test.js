// 실제 학교 홈페이지에서 저장해 둔 화면(test/fixtures)으로 전자정부형 게시판 읽기를 검사한다.
// (2026-12-06 저장. 홈페이지 구조가 바뀌면 새로 저장해서 이 테스트로 먼저 확인할 것)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as egov from "../src/platforms/egov.js";
import { boardFromUrl } from "../src/index.js";

const fx = (name) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8");

const cases = [
  {
    name: "부산 남산중",
    file: "busan-namsan",
    page: "https://school.busanedu.net/p-namsan-m/main.do",
    config: { host: "https://school.busanedu.net", site: "p-namsan-m", mi: "668670", bbsId: "1030515" },
    first: { externalId: "53858769", title: "2026학년도 12월 보건소식지", postedAt: "2026-12-04" },
  },
  {
    name: "경기 천현초",
    file: "gyeonggi-chunhyun",
    page: "https://chunhyun-e.goepj.kr/chunhyun-e/main.do",
    config: { host: "https://chunhyun-e.goepj.kr", site: "chunhyun-e", mi: "10090", bbsId: "6747" },
    first: { externalId: "1362996", title: "2027학년도 교육계획 수립을 위한 설문조사 및 참고자료(활동영상)", postedAt: "2026-12-04" },
  },
  {
    name: "경북 청도중",
    file: "gyeongbuk-cheongdo",
    page: "https://school.gyo6.net/cheongdoms/main.do?sysId=cheongdoms",
    config: { host: "https://school.gyo6.net", site: "cheongdoms", mi: "108948", bbsId: "39257" },
    first: { externalId: "17043938", postedAt: "2026-12-01" },
  },
  {
    name: "대구 구지중",
    file: "daegu-guji",
    page: "https://guji.dge.ms.kr/gujim/main.do",
    config: { host: "https://guji.dge.ms.kr", site: "gujim", mi: "10049144", bbsId: "10049144" },
    first: { externalId: "41364902", postedAt: "2026-11-30" },
  },
  {
    name: "제주 고산중",
    file: "jeju-gosan",
    page: "https://school.jje.go.kr/gosan/main.do",
    config: { host: "https://school.jje.go.kr", site: "gosan", mi: "103470", bbsId: "114643" },
    first: { externalId: "40787517", postedAt: "2026-12-05" },
  },
  {
    name: "세종 고운중",
    file: "sejong-gowoon",
    page: "https://gowoon.sjedums.kr/gowoon-m/main.do?sso=ok",
    config: { host: "https://gowoon.sjedums.kr", site: "gowoon-m", mi: "7866", bbsId: "4490" },
    first: { externalId: "202977", title: "이응패스 종료에 따른 모두의카드 전환 홍보", postedAt: "2026-12-03" },
  },
  {
    name: "경남 가조중",
    file: "gyeongnam-gajo",
    page: "https://gajo-m.gne.go.kr/gajo-m/main.do",
    config: { host: "https://gajo-m.gne.go.kr", site: "gajo-m", mi: "129926", bbsId: "110343" },
    first: { externalId: "100674633", title: "교복 지원 정책 개선을 위한 설문조사 안내", postedAt: "2026-11-26" },
  },
];

for (const c of cases) {
  test(`${c.name}: 첫 화면에서 가정통신문 게시판을 찾는다`, () => {
    const html = fx(`${c.file}-main.html`);
    assert.ok(egov.matches(html));
    const [best] = egov.discover(html, c.page);
    assert.deepEqual(best.config, c.config);
    assert.match(best.label, /^가정통신/);
  });

  test(`${c.name}: 목록 화면에서 글·작성일을 읽는다`, () => {
    const posts = egov.parseList(fx(`${c.file}-list.html`), c.config);
    assert.ok(posts.length >= 10, `글 ${posts.length}개`);
    assert.ok(posts.every((p) => /^\d+$/.test(p.externalId) && p.title && /^\d{4}-\d{2}-\d{2}$/.test(p.postedAt)));
    assert.equal(new Set(posts.map((p) => p.externalId)).size, posts.length);
    const [first] = posts;
    for (const [k, v] of Object.entries(c.first)) assert.equal(first[k], v, k);
    assert.equal(first.url, egov.viewUrl(c.config, first.externalId));
  });
}

test("경기 천현초: 돌봄교실·교육청 가정통신문보다 학교 가정통신문이 먼저", () => {
  const list = egov.discover(fx("gyeonggi-chunhyun-main.html"), "https://chunhyun-e.goepj.kr/chunhyun-e/main.do");
  assert.deepEqual(list.map((b) => b.config.bbsId), ["6747", "8731", "7826"]);
  assert.deepEqual(list[1].path, ["방과후·돌봄", "초등돌봄교실"]);
});

test("부산 남산중: 교육청 사이트로 가는 메뉴는 게시판 목록에서 뺀다", () => {
  const boards = egov.listBoards(fx("busan-namsan-main.html"), "https://school.busanedu.net/p-namsan-m/main.do");
  assert.ok(boards.length > 20);
  assert.ok(boards.every((b) => b.config.host === "https://school.busanedu.net" && b.config.site === "p-namsan-m"));
});

test("공지(위에 고정된 글)를 표시한다", () => {
  const posts = egov.parseList(fx("gyeonggi-chunhyun-list.html"), cases[1].config);
  assert.deepEqual(posts.slice(0, 4).map((p) => p.pinned), [true, true, true, false]);
});

test("상세 화면: 부산(data-path 첨부)", () => {
  const d = egov.parseView(fx("busan-namsan-view.html"), cases[0].config);
  assert.equal(d.postedAt, "2026-12-02");
  assert.equal(d.title, "지방교육재정교부금 제도 개편 관련 안내");
  assert.deepEqual(d.attachments, [
    {
      name: "지방교육재정제도 개편 안내 가정통신문.hwp",
      url: "https://school.busanedu.net/upload/bbs/files/2026/mskul/p-namsan-m/ntt/1030515/12/5d8b9393d7dd4d859083ecda245be5e1.hwp",
    },
  ]);
});

test("상세 화면: 경기(DEXT5 업로더 첨부)", () => {
  const d = egov.parseView(fx("gyeonggi-chunhyun-view.html"), cases[1].config);
  assert.equal(d.postedAt, "2026-11-30");
  assert.equal(d.title, "2026학년도 4기 방과후 프로그램 신청 안내");
  assert.equal(d.attachments.length, 1);
  assert.equal(d.attachments[0].url, "https://chunhyun-e.goepj.kr/upload/chunhyun-e/na/bbs_6747/2026/11/1a2ded4b-4e9e-42cb-abc7-b6365b455493.jpg");
});

test("상세 화면: 경북(xFreeUploader 첨부, 주석 처리된 옛 코드는 무시)", () => {
  const d = egov.parseView(fx("gyeongbuk-cheongdo-view.html"), cases[2].config);
  assert.equal(d.postedAt, "2026-12-01");
  assert.equal(d.attachments.length, 1);
  assert.equal(d.attachments[0].name, "(첨부) 경상북도교육청연구원 교육지원부) [붙임 2] 공통 가정통신문.hwp");
  assert.match(d.attachments[0].url, /^https:\/\/school\.gyo6\.net\/upload\/apple\/na\/bbs_1000\/ntt_17043938\//);
});

test("상세 화면: 대구(첨부 없음)", () => {
  const d = egov.parseView(fx("daegu-guji-view.html"), cases[3].config);
  assert.equal(d.postedAt, "2026-12-02");
  assert.equal(d.title, "2026학년도 12월 9일(수)~11일(금) 일과 운영 변경 안내");
  assert.deepEqual(d.attachments, []);
});

test("상세 화면: 제주(평범한 링크 첨부, 미리보기 링크는 제외)", () => {
  const d = egov.parseView(fx("jeju-gosan-view.html"), cases[4].config);
  assert.equal(d.postedAt, "2026-12-05");
  assert.deepEqual(d.attachments, [
    {
      name: "학부모용 학교폭력 예방교육 '어울림 더하기' 콘텐츠 활용 안내.pdf",
      url: "https://www.jje.go.kr/board/download.jje?boardId=BBS_0000840&dataSid=1488860&fileSid=1426787",
    },
  ]);
});

test("상세 화면: 세종·경남(fileKey 링크, 이름 뒤 '(다운로드 : N회)' 는 뗀다)", () => {
  const sj = egov.parseView(fx("sejong-gowoon-view.html"), cases[5].config);
  assert.equal(sj.postedAt, "2026-12-03");
  assert.deepEqual(sj.attachments.map((a) => a.name), [
    "세종특별자치시 대중교통과_대중교통비 지원제도 변경 안내(청소년용).hwpx",
    "세종특별자치시 대중교통과_리플릿(어플설치하기).png",
  ]);
  assert.equal(sj.attachments[0].url, "https://gowoon.sjedums.kr/common/nttFileDownload.do?fileKey=a1b30886416b23d0dfe0ecee7c654474");
  const gn = egov.parseView(fx("gyeongnam-gajo-view.html"), cases[6].config);
  assert.deepEqual(gn.attachments, [
    {
      name: "가정통신문(교복지원 정책개선을 위한 설문조사 안내).hwp",
      url: "https://gajo-m.gne.go.kr/common/nttFileDownload.do?fileKey=2cf8f52475a7098e735b60b3d50cc6b4",
    },
  ]);
});

test("게시판 주소를 직접 붙여 넣으면 전자정부형으로 알아본다 (목록·상세 주소 모두)", () => {
  assert.deepEqual(boardFromUrl("https://school.busanedu.net/p-namsan-m/na/ntt/selectNttList.do?mi=668670&bbsId=1030515"), {
    platform: "egov",
    config: cases[0].config,
  });
  assert.deepEqual(
    boardFromUrl("https://chunhyun-e.goepj.kr/chunhyun-e/na/ntt/selectNttInfo.do?mi=10090&bbsId=6747&nttSn=1361618").config,
    cases[1].config,
  );
  assert.equal(egov.configFromUrl("https://school.busanedu.net/p-namsan-m/main.do"), null);
});

test("전남 강진대구중: 첫 화면 '가정통신문 더보기 MORE' 버튼 글자를 메뉴 이름에서 뗀다", () => {
  const list = egov.discover(fx("jeonnam-gjdaegu-main.html"), "https://gjdaegu.jge.ms.kr/gjdaegu_ms/main.do?sysId=gjdaegu_ms");
  assert.deepEqual(list.map((b) => b.label), ["가정통신문", "가정통신문(교육청)"]);
  const config = list[0].config;
  assert.deepEqual(config, { host: "https://gjdaegu.jge.ms.kr", site: "gjdaegu_ms", mi: "64904", bbsId: "64904" });
  const posts = egov.parseList(fx("jeonnam-gjdaegu-list.html"), config);
  assert.equal(posts.length, 10);
  const d = egov.parseView(fx("jeonnam-gjdaegu-view.html"), config);
  assert.equal(d.postedAt, "2026-12-02");
  assert.equal(d.attachments.length, 1);
});

test("광주 각화중: 목록은 공개, 상세는 로그인 화면으로 보냄 → 로그인 화면으로 알아본다", () => {
  const [best] = egov.discover(fx("gwangju-gakhwa-main.html"), "https://ngakhwa.jge.ms.kr/gakhwa_ms/main.do");
  const posts = egov.parseList(fx("gwangju-gakhwa-list.html"), best.config);
  assert.equal(posts.length, 10);
  assert.ok(posts.every((p) => p.postedAt), "작성일은 목록에서 얻는다");
  assert.ok(egov.isLoginPage(fx("gwangju-gakhwa-view.html")));
  assert.ok(!egov.isLoginPage(fx("busan-namsan-view.html")));
});

test("광주 고실중: 가정통신문 메뉴가 로그인 전용이면 까닭을 알려 준다", () => {
  const html = fx("gwangju-gosil-main.html");
  assert.ok(egov.matches(html));
  assert.deepEqual(egov.discover(html, "https://ngosil.jge.ms.kr/gosil_ms/main.do"), []);
  assert.match(egov.diagnose(html), /가정통신문.*로그인한 회원에게만/);
  assert.equal(egov.diagnose(fx("busan-namsan-main.html")), null);
});

test("부산 개금고: 메뉴 이름이 '가정&학생통신문' 이어도 찾는다", () => {
  const [best] = egov.discover(fx("busan-kaekeum-main.html"), "http://school.busanedu.net/kaekeum-h/main.do");
  assert.equal(best.label, "가정&학생통신문");
  assert.equal(best.config.bbsId, "1022416");
});

test("광주 새 누리집 메뉴(menuAccessCheck): 서버가 허락하면 게시판으로 쓰고, 막으면 locked", async () => {
  const html = fx("gwangju-gosil-main.html");
  const calls = [];
  const answer = (access) => ({
    post: async (url, form) => {
      calls.push([url, form]);
      return {
        status: 200,
        url,
        text: JSON.stringify({
          menuTy: '"BBS"',
          menuUrl: JSON.stringify(`/gosil_ms/na/ntt/selectNttList.do?mi=${form.menuId}&bbsId=5144`),
          accessVal: JSON.stringify(access),
        }),
      };
    },
  });
  const open = await egov.checkLockedMenus(answer("Y"), html, "https://ngosil.jge.ms.kr/gosil_ms/main.do");
  assert.deepEqual(calls[0], ["https://ngosil.jge.ms.kr/gosil_ms/mn/menu/menuAccess.do", { menuId: "9287" }]);
  assert.deepEqual(open.boards[0].config, { host: "https://ngosil.jge.ms.kr", site: "gosil_ms", mi: "9287", bbsId: "5144" });
  const closed = await egov.checkLockedMenus(answer("N"), html, "https://ngosil.jge.ms.kr/gosil_ms/main.do");
  assert.deepEqual(closed, { boards: [], locked: ["가정통신문"] });
});
