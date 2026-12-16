// 운영자 웹의 서버 쪽 도우미 테스트 (실제 사이트·실제 DB 에 접속하지 않음)
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseSchoolInfo, toSchool, searchSchools } from "../lib/neis.js";
import { createMemoryStore } from "../lib/store/memory.js";
import { parseKeywords, applyCrawlResult } from "../lib/store/shared.js";
import { isCronAuthorized } from "../lib/cron.js";
import { boardLink, validateBoardChoice, explainError } from "../lib/boards.js";
import { timeAgo, formatDate } from "../lib/format.js";

const NEIS_SAMPLE = {
  schoolInfo: [
    { head: [{ list_total_count: 1 }, { RESULT: { CODE: "INFO-000", MESSAGE: "정상 처리되었습니다." } }] },
    {
      row: [
        {
          ATPT_OFCDC_SC_CODE: "K10", SD_SCHUL_CODE: "7852025", SCHUL_NM: "세연중학교", SCHUL_KND_SC_NM: "중학교",
          LCTN_SC_NM: "강원특별자치도", JU_ORG_NM: "강원특별자치도태백교육지원청", ORG_RDNMA: "강원특별자치도 태백시 연지로33번길 26",
          HMPG_ADRES: "seyeon.gwe.ms.kr",
        },
      ],
    },
  ],
};

test("나이스 응답을 학교 정보로 바꾼다", () => {
  const { schools, total } = parseSchoolInfo(NEIS_SAMPLE);
  assert.equal(total, 1);
  assert.equal(schools[0].name, "세연중학교");
  assert.equal(schools[0].neis_code, "7852025");
  assert.equal(schools[0].homepage, "http://seyeon.gwe.ms.kr");
});

test("나이스: 결과 없음(INFO-200)은 빈 목록, 쓸모없는 홈페이지 주소는 비운다", () => {
  assert.deepEqual(parseSchoolInfo({ RESULT: { CODE: "INFO-200", MESSAGE: "해당하는 데이터가 없습니다." } }), { schools: [], total: 0 });
  assert.equal(toSchool({ HMPG_ADRES: "http://" }).homepage, "");
  assert.throws(() => parseSchoolInfo({ RESULT: { CODE: "ERROR-290", MESSAGE: "인증키가 유효하지 않습니다." } }), /인증키/);
});

test("나이스 검색: 인증키가 없으면 5개만, 있으면 키를 붙여 요청", async () => {
  const urls = [];
  const fake = async (url) => {
    urls.push(url);
    return { ok: true, json: async () => NEIS_SAMPLE };
  };
  const r1 = await searchSchools("세연", { key: undefined, fetchImpl: fake });
  assert.equal(r1.limited, true);
  assert.match(urls[0], /pSize=5/);
  assert.doesNotMatch(urls[0], /KEY=/);
  const r2 = await searchSchools("세연", { key: "abc", fetchImpl: fake });
  assert.equal(r2.limited, false);
  assert.match(urls[1], /KEY=abc/);
  const r3 = await searchSchools("세", { fetchImpl: fake });
  assert.equal(r3.schools.length, 0, "한 글자는 검색하지 않음");
  assert.equal(urls.length, 2);
});

test("제외 단어 정리", () => {
  assert.deepEqual(parseKeywords(" 급식, 식단표 ,, 급식\n방과후"), ["급식", "식단표", "방과후"]);
  assert.deepEqual(parseKeywords(""), []);
});

test("크론 비밀 값 확인", () => {
  assert.equal(isCronAuthorized("Bearer s3cret", "s3cret"), true);
  assert.equal(isCronAuthorized("Bearer wrong", "s3cret"), false);
  assert.equal(isCronAuthorized(null, "s3cret"), false);
  assert.equal(isCronAuthorized("Bearer ", ""), false, "비밀 값이 없으면 항상 거절");
  assert.equal(isCronAuthorized("Bearer undefined", undefined), false);
});

const NURI = { host: "http://seyeon.gwe.ms.kr", boardId: "1234", menuId: "0401", sysId: "seyeon" };

test("게시판 주소 만들기와 브라우저에서 온 설정 검사", () => {
  assert.equal(boardLink("nuri", NURI), "http://seyeon.gwe.ms.kr/boardCnts/list.do?boardID=1234&m=0401&s=seyeon");
  assert.deepEqual(validateBoardChoice("nuri", NURI).config, NURI);
  assert.throws(() => validateBoardChoice("nope", NURI), /지원하지 않는/);
  assert.throws(() => validateBoardChoice("nuri", { host: "x" }), /올바르지 않아요/);
  assert.throws(() => validateBoardChoice("nuri", { ...NURI, extra: { a: 1 } }), /형식/);
});

test("오류 설명은 교사가 읽을 수 있는 말로", () => {
  assert.match(explainError({ code: "ENOTFOUND", message: "getaddrinfo ENOTFOUND x" }).message, /주소를 찾을 수 없어요/);
  assert.equal(explainError(new Error("그냥 오류")).message, "그냥 오류");
});

test("개발용 저장소: 등록 → 중복 확인 → 수집 기록 → 목록 요약 → 삭제", async () => {
  const store = createMemoryStore({ persist: false });
  const school = await store.createSchool({
    school: { name: "세연중학교", homepage: "http://seyeon.gwe.ms.kr/", neis_code: "7852025" },
    board: { platform: "nuri", config: NURI, exclude_keywords: ["급식"] },
  });
  assert.equal(school.status, "draft");
  assert.ok(await store.findDuplicate({ neis_code: "7852025" }));
  assert.ok(await store.findDuplicate({ homepage: "seyeon.gwe.ms.kr" }), "주소로도 중복을 찾는다");
  await assert.rejects(store.createSchool({ school: { name: "또", homepage: "x", neis_code: "7852025" } }), /이미 등록/);

  const full = await store.getSchool(school.id);
  const board = full.boards[0];
  assert.equal(board.baseline_done, false);
  assert.deepEqual(board.exclude_keywords, ["급식"]);

  const posts = [
    { externalId: "3", title: "[가정통신문] 겨울방학 안내", url: "u3", category: "가정통신문" },
    { externalId: "2", title: "급식 안내", url: "u2", notify: false },
  ];
  assert.equal(await store.recordCrawl(board.id, { ok: true, method: "rss", posts }), 2);
  assert.equal(await store.recordCrawl(board.id, { ok: true, method: "rss", posts }), 0, "같은 글은 다시 저장하지 않음");
  await store.recordCrawl(board.id, { ok: false, error: "시간 초과" });
  await store.recordCrawl(board.id, { ok: false, error: "시간 초과" });

  const [summary] = await store.listSchools();
  assert.equal(summary.post_count, 2);
  assert.equal(summary.latest_post.external_id, "3");
  assert.equal(summary.fail_count, 2);
  assert.equal(summary.last_error, "시간 초과");

  const logs = await store.listCrawlLogs({ schoolId: school.id });
  assert.equal(logs.length, 4);
  assert.equal(logs[0].school_name, "세연중학교");
  assert.equal((await store.listCrawlLogs({ onlyFailed: true })).length, 2);

  await store.updateSchool(school.id, { status: "active", bogus: 1 });
  assert.equal((await store.getSchool(school.id)).status, "active");
  assert.equal((await store.getSchool(school.id)).bogus, undefined, "허용한 칸만 바꾼다");

  await store.deleteSchool(school.id);
  assert.equal((await store.listSchools()).length, 0);
  assert.equal((await store.listCrawlLogs()).length, 0);
});

test("수집 결과 반영: 성공하면 실패 횟수 초기화", () => {
  const b = { fail_count: 0 };
  applyCrawlResult(b, { ok: false, error: "x" }, "t1");
  applyCrawlResult(b, { ok: false, error: "y" }, "t2");
  assert.equal(b.fail_count, 2);
  applyCrawlResult(b, { ok: true, method: "list" }, "t3");
  assert.equal(b.fail_count, 0);
  assert.equal(b.last_success_at, "t3");
  assert.equal(b.baseline_done, true);
});

test("시간 표시", () => {
  const now = Date.parse("2026-12-07T12:00:00Z");
  assert.equal(timeAgo(null), "아직 없음");
  assert.equal(timeAgo("2026-12-07T11:58:00Z", now), "2분 전");
  assert.equal(timeAgo("2026-12-07T09:00:00Z", now), "3시간 전");
  assert.equal(formatDate("2026-12-04"), "12월 4일");
});

test("대시보드 숫자: 기간 안의 수집·실패·새 글만 센다", async () => {
  const store = createMemoryStore({ persist: false });
  const s = await store.createSchool({ school: { name: "가", homepage: "a.kr" }, board: { platform: "nuri", config: NURI } });
  const boardId = (await store.getSchool(s.id)).boards[0].id;
  await store.recordCrawl(boardId, { ok: true, method: "rss", posts: [{ externalId: "1", title: "t", url: "u" }] });
  await store.recordCrawl(boardId, { ok: false, error: "x" });
  const since = new Date(Date.now() - 3600e3).toISOString();
  assert.deepEqual(await store.stats({ since }), { checks: 2, failures: 1, newPosts: 1 });
  assert.deepEqual(await store.stats({ since: new Date(Date.now() + 3600e3).toISOString() }), { checks: 0, failures: 0, newPosts: 0 });
});

test("게시판 진단: 단계별 결과와 막힌 곳 요약 (가짜 네트워크)", async () => {
  const { diagnoseBoard } = await import("../lib/diagnose.js");
  const board = { platform: "nuri", config: NURI, exclude_keywords: [] };
  const now = new Date("2026-12-07T12:00:00+09:00");
  const okDeps = {
    createSession: () => ({ get: async (url) => ({ status: 200, url, text: "" }) }),
    fetchBoard: async () => ({ method: "list", posts: [{ externalId: "9", title: "겨울방학 안내", url: "u", postedAt: null }] }),
    fetchPostDetail: async () => ({ postedAt: "2026-12-04", attachments: [{ name: "a.hwp", url: "x" }] }),
  };
  const good = await diagnoseBoard({ homepage: "http://seyeon.gwe.ms.kr/", board }, { now, deps: okDeps });
  assert.equal(good.ok, true);
  assert.equal(good.steps.length, 4);
  assert.match(good.steps[1].message, /RSS 가 꺼져/);
  assert.match(good.steps[3].message, /3일 전/);

  const stale = await diagnoseBoard({ homepage: "http://a.kr/", board }, {
    now, deps: { ...okDeps, fetchPostDetail: async () => ({ postedAt: "2026-03-01", attachments: [] }) },
  });
  assert.equal(stale.ok, true);
  assert.ok(stale.steps[3].warn, "오래된 게시판은 경고");

  const broken = await diagnoseBoard({ homepage: "http://a.kr/", board }, {
    now,
    deps: {
      ...okDeps,
      createSession: () => ({ get: async () => { throw Object.assign(new Error("getaddrinfo ENOTFOUND a.kr"), { code: "ENOTFOUND" }); } }),
      fetchBoard: async () => { throw Object.assign(new Error("시간 초과"), { code: "TIMEOUT" }); },
    },
  });
  assert.equal(broken.ok, false);
  assert.match(broken.summary, /홈페이지 연결/);
  assert.match(broken.steps[0].message, /주소를 찾을 수 없어요/);
  assert.equal(broken.steps.length, 2, "글을 못 읽으면 상세 단계는 건너뜀");
});

// ── 수집 서버(크론) 연결 ──
import { runScheduledCrawl } from "../lib/crawl.js";

test("개발용 모드에서는 수집하지 않고 안내만 돌려준다", async () => {
  let loaded = false;
  const r = await runScheduledCrawl({ mode: () => "dev", loadCore: async () => { loaded = true; } });
  assert.equal(r.connected, false);
  assert.equal(loaded, false);
});

test("Supabase 모드에서는 service role key 로 저장소를 만들고 runCrawl 을 부른다", async () => {
  const calls = {};
  const core = {
    createSupabaseStore: (opts) => { calls.store = opts; return { kind: "store" }; },
    createExpoPush: (opts) => { calls.push = opts; return { kind: "push" }; },
    runCrawl: async (opts) => { calls.run = opts; return { picked: 2, newPosts: 1 }; },
  };
  const r = await runScheduledCrawl({
    mode: () => "supabase",
    config: () => ({ url: "https://x.supabase.co", anonKey: "anon", serviceKey: "service" }),
    loadCore: async () => core,
    log: () => {},
  });
  assert.deepEqual(calls.store, { url: "https://x.supabase.co", serviceRoleKey: "service" });
  assert.equal(calls.run.store.kind, "store");
  assert.equal(calls.run.push.kind, "push");
  assert.equal(calls.run.limit, 10);
  assert.equal(r.connected, true);
  assert.equal(r.newPosts, 1);
});

test("새 게시판 시스템(egov·seoul·usm·xboard)도 게시판 주소를 보여 주고 설정을 확인한다", () => {
  const cases = [
    ["egov", { host: "https://guji.dge.ms.kr", site: "gujim", mi: "10049144", bbsId: "10049144" },
      "https://guji.dge.ms.kr/gujim/na/ntt/selectNttList.do?mi=10049144&bbsId=10049144"],
    ["seoul", { host: "https://example.sen.es.kr", menuNo: "71345" }, "https://example.sen.es.kr/71345/subMenu.do"],
    ["usm", { host: "https://school.use.go.kr", site: "abc-m", menu: "M010302" }, "https://school.use.go.kr/abc-m/M010302/"],
    ["xboard", { host: "http://example.gen.hs.kr", path: "/xboard/board.php", tbnum: "7" },
      "http://example.gen.hs.kr/xboard/board.php?tbnum=7"],
  ];
  for (const [platform, config, url] of cases) {
    assert.equal(boardLink(platform, config), url, platform);
    assert.deepEqual(validateBoardChoice(platform, { ...config, loginRequired: true }).config, { ...config, loginRequired: true }, platform);
  }
  // 다른 학교 주소로 바꿔치기한 설정은 막는다
  assert.throws(() => validateBoardChoice("egov", { host: "javascript:alert(1)", site: "a", mi: "1", bbsId: "1" }), /올바르지 않아요/);
});

// ── 앱 기기 등록 입력 확인 ──
import { parseRegistration, isPushToken, MAX_SCHOOLS, registerDevice } from "../lib/devices.js";

test("기기 등록: 올바른 입력은 정리해서 돌려주고, 이상한 입력은 막는다", () => {
  const token = "ExponentPushToken[abcdefghij0123456789]";
  const sid = "0b9c2f1e-1234-4abc-8def-0123456789ab";
  assert.deepEqual(parseRegistration({ pushToken: token, platform: "ios", role: "parent", schoolIds: [sid, sid] }), {
    pushToken: token, platform: "ios", role: "parent", schoolIds: [sid], scheduleAlerts: true,
  });
  // 학사일정 알림: 보내지 않으면 켬, 끔도 받는다, 이상한 값은 막는다
  assert.equal(parseRegistration({ pushToken: token, scheduleAlerts: false }).scheduleAlerts, false);
  assert.throws(() => parseRegistration({ pushToken: token, scheduleAlerts: "yes" }), /학사일정/);
  assert.deepEqual(parseRegistration({ pushToken: token }).schoolIds, []);
  assert.equal(isPushToken("hello"), false);
  assert.throws(() => parseRegistration({ pushToken: "hello" }), /토큰/);
  assert.throws(() => parseRegistration({ pushToken: token, role: "teacher" }), /역할/);
  assert.throws(() => parseRegistration({ pushToken: token, platform: "windows" }), /기기 종류/);
  assert.throws(() => parseRegistration({ pushToken: token, schoolIds: ["1); drop table"] }), /학교 번호/);
  const many = Array.from({ length: MAX_SCHOOLS + 1 }, (_, i) => `0b9c2f1e-1234-4abc-8def-${String(i).padStart(12, "0")}`);
  assert.throws(() => parseRegistration({ pushToken: token, schoolIds: many }), /까지/);
  // 이름·전화번호 같은 다른 값은 받아도 버린다
  assert.equal("name" in parseRegistration({ pushToken: token, name: "홍길동" }), false);
});

test("소개 페이지: 학교를 지역별로 묶는다(지역 없으면 기타)", async () => {
  const { groupByRegion, UPDATES } = await import("../lib/public-info.js");
  const groups = groupByRegion([
    { id: "1", name: "가중학교", region: "강원특별자치도" },
    { id: "2", name: "나초등학교", region: "" },
    { id: "3", name: "다고등학교", region: "강원특별자치도" },
  ]);
  assert.deepEqual(groups.map((g) => [g.region, g.schools.length]), [["강원특별자치도", 2], ["기타", 1]]);
  // 새 소식은 날짜가 새 것부터
  const dates = UPDATES.map((u) => u.date);
  assert.deepEqual(dates, [...dates].sort().reverse());
});

// ── 소개 페이지 새 기능: 학교 추가 신청·새 글 표시·알림 보낸 수 ──
import { validateSchoolRequest, isRecent as isRecentPost } from "../lib/public-info.js";

test("학교 추가 신청: 학교 이름만 있으면 되고, 개인정보 칸은 없다", () => {
  const r = validateSchoolRequest({ school_name: "  ○○중학교 ", region: "", note: "" });
  assert.deepEqual(r, { ok: true, value: { school_name: "○○중학교", region: null, note: null } });
  assert.equal(validateSchoolRequest({ school_name: "가" }).ok, false);
  assert.equal(validateSchoolRequest({ school_name: "가".repeat(61) }).ok, false);
  assert.equal(validateSchoolRequest({ school_name: "○○중학교", note: "가".repeat(301) }).ok, false);
  // 숨은 칸을 채운 자동 프로그램
  assert.equal(validateSchoolRequest({ school_name: "○○중학교", website: "http://spam" }).bot, true);
});

test("새 글 표시: 작성일이 최근 3일 안일 때만", () => {
  const now = new Date("2026-12-14T12:00:00+09:00");
  assert.equal(isRecentPost("2026-12-14", { now }), true);
  assert.equal(isRecentPost("2026-12-12", { now }), true);
  assert.equal(isRecentPost("2026-12-11", { now }), false);
  assert.equal(isRecentPost(null, { now }), false);
  assert.equal(isRecentPost("이상한 날짜", { now }), false);
});

test("개발용 저장소: 학교 추가 신청 저장·상태 바꾸기·지우기, 알림 보낸 수", async () => {
  const store = createMemoryStore({ persist: false });
  const a = await store.createSchoolRequest({ school_name: "가나중학교", region: "강원", note: null });
  await store.createSchoolRequest({ school_name: "다라초등학교", region: null, note: "홈페이지 주소 몰라요" });
  assert.equal(await store.countSchoolRequestsSince(new Date(Date.now() - 86400000).toISOString()), 2);
  await store.updateSchoolRequest(a.id, { status: "done" });
  let list = await store.listSchoolRequests();
  assert.equal(list.find((r) => r.id === a.id).status, "done");
  await store.deleteSchoolRequest(a.id);
  list = await store.listSchoolRequests();
  assert.deepEqual(list.map((r) => r.school_name), ["다라초등학교"]);
  assert.deepEqual(await store.publicStats(), { notified: 0 });
});

// ---- 학교 공지 (lib/notice.js, 006_school_notices.sql) ----
import { parseNotice, newNoticeRow, noticeUrl, originFromHeaders, explainNoticeError, sendNoticePush, kstToday, isNoticeRow } from "../lib/notice.js";

test("공지: 제목·내용을 다듬고, 비었거나 너무 길면 알아듣기 쉬운 오류", () => {
  assert.deepEqual(parseNotice({ title: "  내일   단축 수업 ", body: "4교시까지\r\n수업합니다.  \n\n" }), { title: "내일 단축 수업", body: "4교시까지\n수업합니다." });
  assert.throws(() => parseNotice({ title: " ", body: "x" }), /제목을 써/);
  assert.throws(() => parseNotice({ title: "t", body: "" }), /내용을 써/);
  assert.throws(() => parseNotice({ title: "가".repeat(101), body: "x" }), /100자/);
  assert.throws(() => parseNotice({ title: "t", body: "가".repeat(2001) }), /2000자/);
});

test("공지 행: 게시판 없이 manual: 앞말, 공지 말머리, 한국 날짜", () => {
  const row = newNoticeRow({ schoolId: "s1", title: "t", body: "b", now: new Date("2026-12-14T16:30:00Z") });
  assert.equal(row.board_id, null);
  assert.equal(row.source, "manual");
  assert.match(row.external_id, /^manual:[0-9a-f-]{36}$/);
  assert.equal(row.category, "공지");
  assert.equal(row.posted_at, "2026-12-15"); // 한국 시각으로는 다음 날 새벽
  assert.equal(kstToday(new Date("2026-12-14T14:59:00Z")), "2026-12-14");
  assert.ok(isNoticeRow(row));
  assert.equal(isNoticeRow({ source: "crawl", external_id: "123" }), false);
});

test("공지 주소: 사이트 주소 + /n/번호, 요청 머리말로 사이트 주소 알아내기", () => {
  assert.equal(noticeUrl("https://a.kr/", 7), "https://a.kr/n/7");
  const h = (o) => ({ get: (k) => o[k] ?? null });
  assert.equal(originFromHeaders(h({ host: "localhost:3000" })), "http://localhost:3000");
  assert.equal(originFromHeaders(h({ host: "x.vercel.app", "x-forwarded-proto": "https" })), "https://x.vercel.app");
  assert.equal(originFromHeaders(h({ host: "internal", "x-forwarded-host": "homenotice.kr", "x-forwarded-proto": "https,http" })), "https://homenotice.kr");
});

test("006 을 실행하지 않았을 때의 오류를 안내 문장으로 바꾼다", () => {
  assert.match(explainNoticeError(new Error('공지 저장: column "source" of relation "posts" does not exist')), /006_school_notices\.sql/);
  assert.match(explainNoticeError(new Error('null value in column "board_id" of relation "posts" violates not-null constraint')), /006/);
  assert.equal(explainNoticeError(new Error("다른 오류")), "다른 오류");
});

test("개발용 저장소: 공지 저장·조회·숨기기·다시 보낼 표시", async () => {
  const store = createMemoryStore({ persist: false });
  const s = await store.createSchool({ school: { name: "세연중학교", homepage: "https://seyeon.gwe.ms.kr" } });
  const p = await store.createNotice(newNoticeRow({ schoolId: s.id, title: "단축 수업", body: "내용" }), { origin: "http://localhost:3000" });
  assert.equal(p.url, `http://localhost:3000/n/${p.id}`);
  const got = await store.getNotice(p.id);
  assert.equal(got.body, "내용");
  assert.equal(got.school.name, "세연중학교");
  assert.equal((await store.listNotices({ schoolId: s.id })).length, 1);
  // 앱·웹 목록에도 같은 글로 보인다
  assert.equal((await store.listPosts({ schoolId: s.id }))[0].id, p.id);
  await store.setPostHidden(p.id, true);
  assert.equal((await store.getNotice(p.id)).hidden, true);
  await store.setPushPending(p.id, true);
  assert.equal((await store.getNotice(p.id)).push_pending, true);
  await assert.rejects(store.createNotice(newNoticeRow({ schoolId: "없는학교", title: "t", body: "b" }), { origin: "x" }), /학교를 찾을 수 없어요/);
});

test("공지 알림: 개발용 모드는 보내지 않고, Supabase 모드는 '공지' 종류로 core 에 넘긴다", async () => {
  const post = { id: 9, school_id: "s1", title: "단축 수업", url: "https://a.kr/n/9" };
  const dev = await sendNoticePush(post, { name: "세연중학교" }, { mode: () => "dev", loadCore: async () => assert.fail("부르면 안 됨") });
  assert.equal(dev.sent, false);
  assert.match(dev.reason, /개발용 모드/);

  let got;
  const core = {
    createSupabaseStore: (o) => ({ o }),
    createExpoPush: () => ({}),
    notifyNewPosts: async ({ alerts }) => {
      got = alerts;
      return { notifiedPosts: 1, devices: 3, sent: 3, failed: 0, errors: [] };
    },
  };
  const r = await sendNoticePush(post, { name: "세연중학교" }, { mode: () => "supabase", config: () => ({ url: "u", serviceKey: "k" }), loadCore: async () => core });
  assert.deepEqual(r, { sent: true, devices: 3, delivered: 3, failed: 0, errors: [] });
  assert.deepEqual(got, [{ id: 9, schoolId: "s1", schoolName: "세연중학교", title: "단축 수업", url: "https://a.kr/n/9", kind: "notice" }]);
});

/** registerDevice 용 가짜 Supabase: 부른 순서를 기록하고, 정해 둔 결과를 돌려준다 */
function fakeSupabase(reply) {
  const calls = [];
  const chain = (table) => {
    const q = { table, ops: [] };
    const self = new Proxy(q, {
      get(target, prop) {
        if (prop === "then") {
          const r = reply(target);
          return (res, rej) => Promise.resolve(r).then(res, rej);
        }
        return (...args) => {
          target.ops.push([prop, args]);
          return self;
        };
      },
    });
    calls.push(q);
    return self;
  };
  return { calls, from: chain };
}

test("기기 등록: 007 을 실행하기 전이면 학사일정 칸 없이 저장한다", async () => {
  const sid = "0b9c2f1e-1234-4abc-8def-0123456789ab";
  const db = fakeSupabase((q) => {
    const upsert = q.ops.find(([op]) => op === "upsert");
    if (q.table === "devices" && upsert && "schedule_alerts" in upsert[1][0]) {
      return { data: null, error: { message: "Could not find the 'schedule_alerts' column of 'devices'" } };
    }
    if (q.table === "devices") return { data: { id: "d1" }, error: null };
    if (q.table === "schools") return { data: [{ id: sid }], error: null };
    return { data: null, error: null };
  });
  const reg = parseRegistration({ pushToken: "ExponentPushToken[abcdefghij0123456789]", schoolIds: [sid], scheduleAlerts: false });
  assert.deepEqual(await registerDevice(db, reg), { deviceId: "d1", schools: 1 });
  const deviceUpserts = db.calls.filter((c) => c.table === "devices").map((c) => c.ops.find(([op]) => op === "upsert")[1][0]);
  assert.equal(deviceUpserts[0].schedule_alerts, false); // 먼저 켬/끔을 함께 저장해 보고
  assert.ok(!("schedule_alerts" in deviceUpserts[1])); // 칸이 없다고 하면 빼고 다시
});
