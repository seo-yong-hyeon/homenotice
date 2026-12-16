// 학사일정 자동 알림 테스트 (나이스·Supabase·Expo 에 접속하지 않음)
// test/fixtures/neis-schedule.json: 세연중 2026-12-01 ~ 2027-03-31 실제 학사일정
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { neisRows, parseEvents } from "../lib/school-life.js";
import { tomorrowAlert, diffSchedule, buildScheduleMessage, isAlertTime, runScheduleAlerts } from "../lib/schedule-alerts.js";

const SCHEDULE = JSON.parse(readFileSync(new URL("./fixtures/neis-schedule.json", import.meta.url), "utf8"));
const EVENTS = parseEvents(neisRows(SCHEDULE, "SchoolSchedule"));

test("학년별 행사는 학년을 기억한다", () => {
  assert.deepEqual(EVENTS.find((e) => e.name === "졸업식").grades, ["3"]);
  assert.deepEqual(EVENTS.find((e) => e.name === "종업식").grades, ["1", "2"]);
  assert.equal(EVENTS.find((e) => e.name === "목향제").grades, null);
  assert.equal(EVENTS.find((e) => e.name === "겨울방학").closed, true);
  assert.equal(EVENTS.find((e) => e.name === "성탄절").closed, false); // 공휴일은 학교가 정한 휴업일이 아님
});

test("알림 시간: 한국 시간 18~21시", () => {
  assert.equal(isAlertTime(new Date("2026-12-16T09:00:00Z")), true); // 18:00
  assert.equal(isAlertTime(new Date("2026-12-16T11:59:00Z")), true); // 20:59
  assert.equal(isAlertTime(new Date("2026-12-16T12:00:00Z")), false); // 21:00
  assert.equal(isAlertTime(new Date("2026-12-16T08:59:00Z")), false);
});

test("내일 알림: 큰 행사·학년별 행사·방학 시작·시험", () => {
  assert.deepEqual(tomorrowAlert(EVENTS, "2026-12-22").items, ["목향제"]);
  assert.deepEqual(tomorrowAlert(EVENTS, "2027-01-04").items, ["졸업식 (3학년)", "종업식 (1·2학년)"]);
  assert.deepEqual(tomorrowAlert(EVENTS, "2027-01-05").items, ["겨울방학 시작 · 2월 28일까지"]);
  // 2학년만 보는 시험, 이틀간 (11월 30일 저녁에 알림)
  const prevDay = parseEvents(neisRows(SCHEDULE, "SchoolSchedule"));
  assert.deepEqual(tomorrowAlert(prevDay, "2026-11-30").items, ["2학기 2회고사 시작 (2학년) · 2일간"]);
  // 별일 없는 날, 내일이 토요일
  assert.equal(tomorrowAlert(EVENTS, "2026-12-16"), null);
  assert.equal(tomorrowAlert(EVENTS, "2026-12-18"), null);
});

test("내일 알림: 재량휴업일, 개학(주말·삼일절 건너뛰기)", () => {
  const ev = [
    { start: "2026-12-21", end: "2026-12-21", name: "재량휴업일", holiday: true, closed: true, grades: null },
    { start: "2026-12-25", end: "2026-12-25", name: "성탄절", holiday: true, closed: false, grades: null },
  ];
  assert.deepEqual(tomorrowAlert(ev, "2026-12-20").items, ["학교 안 가요 (재량휴업일)"]); // 일요일 저녁 → 월요일
  assert.equal(tomorrowAlert(ev, "2026-12-24"), null); // 공휴일은 알리지 않음
  // 겨울방학이 2월 28일(일)에 끝나고 3월 1일(월, 삼일절) 다음 3월 2일 개학
  assert.deepEqual(tomorrowAlert(EVENTS, "2027-03-01").items, ["개학해요 (겨울방학 끝)"]);
  assert.equal(tomorrowAlert(EVENTS, "2027-02-28"), null); // 내일(3/1)은 공휴일
});

test("일정 비교: 옮겨짐·추가·빠짐, 30일 넘는 것은 빼고, 많으면 묶기", () => {
  const prev = [
    { name: "방학식", start: "2027-01-05", end: "2027-01-05" },
    { name: "목향제", start: "2026-12-23", end: "2026-12-23" },
    { name: "수련회", start: "2027-03-20", end: "2027-03-20" }, // 30일 넘음
    { name: "오늘 행사", start: "2026-12-16", end: "2026-12-16" }, // 오늘 것은 비교 안 함
  ];
  const next = [
    { name: "방학식", start: "2027-01-06", end: "2027-01-06" },
    { name: "학부모 공개수업", start: "2026-12-29", end: "2026-12-29" },
    { name: "수련회", start: "2027-03-27", end: "2027-03-27" },
  ];
  assert.deepEqual(diffSchedule(prev, next, "2026-12-16"), [
    { type: "removed", name: "목향제", date: "2026-12-23" },
    { type: "added", name: "학부모 공개수업", date: "2026-12-29" },
    { type: "moved", name: "방학식", from: "2027-01-05", to: "2027-01-06" },
  ]);
  assert.deepEqual(diffSchedule(prev, prev, "2026-12-16"), []);
  const many = Array.from({ length: 5 }, (_, i) => ({ name: `행사${i}`, start: `2026-12-2${i}`, end: `2026-12-2${i}` }));
  assert.deepEqual(diffSchedule([], many, "2026-12-16"), [{ type: "many", count: 5 }]);
});

test("알림 문구", () => {
  const school = { id: "s1", name: "세연중학교" };
  const day = { target: "2027-01-05", items: ["졸업식 (3학년)", "종업식 (1·2학년)"] };
  const moved = [{ type: "moved", name: "방학식", from: "2027-01-05", to: "2027-01-06" }];
  assert.deepEqual(buildScheduleMessage(school, day, []), {
    title: "세연중학교 내일 일정",
    body: "졸업식 (3학년) · 종업식 (1·2학년)",
    data: { type: "schedule", schoolId: "s1" },
  });
  assert.equal(buildScheduleMessage(school, null, moved).body, "방학식 1월 5일 → 1월 6일");
  assert.equal(buildScheduleMessage(school, day, moved).title, "세연중학교 내일 일정 · 일정 변경");
  assert.equal(buildScheduleMessage(school, null, []), null);
});

/* runScheduleAlerts: 가짜 저장소·가짜 푸시·가짜 나이스 ------------------------------ */

function fakeDb({ schools, tokens = ["ExponentPushToken[aaaaaaaaaaaa]"] }) {
  const runs = new Map();
  const snaps = new Map();
  const deleted = [];
  return {
    runs,
    snaps,
    deleted,
    async listRunSchoolIds(day) {
      return new Set([...runs.keys()].filter((k) => k.endsWith(day)).map((k) => k.split("|")[0]));
    },
    async listActiveSchools() {
      return schools;
    },
    async claimRun(id, day) {
      if (runs.has(`${id}|${day}`)) return false;
      runs.set(`${id}|${day}`, null);
      return true;
    },
    async finishRun(id, day, result) {
      runs.set(`${id}|${day}`, result);
    },
    async getSnapshot(id) {
      return snaps.get(id) ?? null;
    },
    async saveSnapshot(id, events, day) {
      snaps.set(id, { events, fetched_on: day });
    },
    async listAlertTokens() {
      return tokens;
    },
    async deleteDevicesByTokens(t) {
      deleted.push(...t);
    },
  };
}

function fakePush() {
  const sent = [];
  return {
    sent,
    async send(messages) {
      sent.push(...messages);
      return { tickets: messages.map(() => ({ status: "ok" })), invalidTokens: [], errors: [] };
    },
  };
}

const neis = (body) => async () => ({ ok: true, json: async () => body });
const SEYEON = { id: "s1", name: "세연중학교", neis_office: "K10", neis_code: "7852025" };
const EVENING = (ymd) => new Date(`${ymd}T10:00:00Z`); // 한국 19시

test("runScheduleAlerts: 처음에는 일정만 저장(내일 알림은 보냄), 하루 한 번만", async () => {
  const db = fakeDb({ schools: [SEYEON, { id: "s2", name: "코드 없는 학교" }] });
  const push = fakePush();
  const r = await runScheduleAlerts({ db, push, now: EVENING("2027-01-04"), fetchImpl: neis(SCHEDULE), key: "k" });
  assert.equal(r.schools, 1); // 나이스 코드 없는 학교는 건너뜀
  assert.equal(push.sent.length, 1);
  assert.equal(push.sent[0].title, "세연중학교 내일 일정");
  assert.equal(push.sent[0].data.type, "schedule");
  assert.ok(db.snaps.get("s1").events.length > 0);
  // 같은 날 다시 불러도 보내지 않는다
  await runScheduleAlerts({ db, push, now: EVENING("2027-01-04"), fetchImpl: neis(SCHEDULE), key: "k" });
  assert.equal(push.sent.length, 1);
});

test("runScheduleAlerts: 다음 날 일정이 바뀌었으면 변경 알림", async () => {
  const db = fakeDb({ schools: [SEYEON] });
  const push = fakePush();
  // 12월 16일: 첫 저장 (내일 별일 없음 → 알림 없음)
  await runScheduleAlerts({ db, push, now: EVENING("2026-12-16"), fetchImpl: neis(SCHEDULE), key: "k" });
  assert.equal(push.sent.length, 0);
  // 12월 17일: 목향제가 12월 23일 → 12월 24일로 바뀜
  const changed = structuredClone(SCHEDULE);
  for (const row of changed.SchoolSchedule[1].row) if (row.EVENT_NM === "목향제") row.AA_YMD = "20261224";
  await runScheduleAlerts({ db, push, now: EVENING("2026-12-17"), fetchImpl: neis(changed), key: "k" });
  assert.equal(push.sent.length, 1);
  assert.equal(push.sent[0].title, "세연중학교 학사일정 변경");
  assert.equal(push.sent[0].body, "목향제 12월 23일 → 12월 24일");
});

test("runScheduleAlerts: 시간대가 아니면 아무것도 안 함, 나이스 실패면 다음에 다시", async () => {
  const db = fakeDb({ schools: [SEYEON] });
  const push = fakePush();
  const noon = await runScheduleAlerts({ db, push, now: new Date("2027-01-04T03:00:00Z"), fetchImpl: neis(SCHEDULE) });
  assert.match(noon.skipped, /18~21시/);
  const fail = await runScheduleAlerts({
    db, push, now: EVENING("2027-01-04"), key: "k",
    fetchImpl: async () => ({ ok: false, status: 500, json: async () => ({}) }),
  });
  assert.equal(fail.errors.length, 1);
  assert.equal(db.runs.size, 0); // 맡았다고 기록하지 않았으니 10분 뒤 다시 시도
});

test("runScheduleAlerts: 007 표가 없으면 안내만", async () => {
  const db = fakeDb({ schools: [SEYEON] });
  db.listRunSchoolIds = async () => {
    throw new Error('오늘 처리한 학교: relation "public.schedule_alert_runs" does not exist');
  };
  const r = await runScheduleAlerts({ db, push: fakePush(), now: EVENING("2027-01-04") });
  assert.match(r.skipped, /007/);
});
