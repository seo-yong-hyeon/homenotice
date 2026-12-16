// 학교생활 정보(급식·학사일정·시간표) 테스트
// test/fixtures/neis-*.json 은 2026-12-16 에 나이스에서 받은 세연중학교 실제 응답. 테스트는 나이스에 접속하지 않는다.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  addDays, daysBetween, kstDate, schoolWeek, schoolYear, neisRows,
  parseMeals, parseEvents, findVacation, findExam, parseTimetable, parseClasses, parseGradeClass, getSchoolLife,
} from "../lib/school-life.js";

const load = (name) => JSON.parse(readFileSync(new URL(`./fixtures/neis-${name}.json`, import.meta.url), "utf8"));
const MEAL = load("meal");
const SCHEDULE = load("schedule");
const TIMETABLE = load("timetable");
const CLASS = load("class");

test("날짜 도우미: 한국 시간, 이번 주, 학년도", () => {
  assert.equal(kstDate(new Date("2026-12-15T16:00:00Z")), "2026-12-16"); // 한국 새벽 1시
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(daysBetween("2026-12-16", "2027-01-06"), 21);
  assert.deepEqual(schoolWeek("2026-12-16"), { from: "2026-12-14", to: "2026-12-18" }); // 수요일
  assert.deepEqual(schoolWeek("2026-12-19"), { from: "2026-12-21", to: "2026-12-25" }); // 토요일 → 다음 주
  assert.deepEqual(schoolWeek("2026-12-20"), { from: "2026-12-21", to: "2026-12-25" }); // 일요일 → 다음 주
  assert.equal(schoolYear("2027-01-10"), 2026);
  assert.equal(schoolYear("2027-03-02"), 2027);
});

test("나이스 '자료 없음'은 빈 목록, 그 밖의 오류는 알린다", () => {
  assert.deepEqual(neisRows({ RESULT: { CODE: "INFO-200", MESSAGE: "해당하는 데이터가 없습니다." } }, "mealServiceDietInfo"), []);
  assert.throws(() => neisRows({ RESULT: { CODE: "ERROR-290", MESSAGE: "인증키가 유효하지 않습니다." } }, "x"), /인증키/);
});

test("급식: 메뉴 이름과 알레르기 번호를 나누고 날짜 순으로", () => {
  const meals = parseMeals(neisRows(MEAL, "mealServiceDietInfo"));
  assert.equal(meals.length, 5);
  assert.equal(meals[0].date, "2026-12-14");
  assert.equal(meals[0].meal, "중식");
  assert.equal(meals[0].kcal, "745.6");
  assert.deepEqual(meals[0].dishes[0], { name: "홍국쌀밥", allergy: "" });
  assert.deepEqual(meals[0].dishes[1], { name: "감자호박된장국", allergy: "5.6" });
  assert.ok(meals.every((m) => m.dishes.every((d) => !/[<>()]/.test(d.name))));
});

test("학사일정: 토요휴업일은 빼고, 이어지는 방학은 하나로 묶는다", () => {
  const events = parseEvents(neisRows(SCHEDULE, "SchoolSchedule"));
  assert.ok(!events.some((e) => e.name === "토요휴업일"));
  const winter = events.filter((e) => e.name === "겨울방학");
  assert.equal(winter.length, 1);
  assert.deepEqual([winter[0].start, winter[0].end], ["2027-01-06", "2027-02-28"]);
  assert.equal(events.find((e) => e.name === "성탄절").holiday, true);
  assert.equal(events.find((e) => e.name === "목향제").holiday, false);
});

test("학사일정: 학년을 고르면 그 학년이 안 하는 행사는 뺀다", () => {
  const rows = neisRows(SCHEDULE, "SchoolSchedule");
  const all = parseEvents(rows).map((e) => e.name);
  const g1 = parseEvents(rows, { grade: "1" }).map((e) => e.name);
  const g3 = parseEvents(rows, { grade: "3" }).map((e) => e.name);
  assert.ok(all.includes("졸업식") && all.includes("종업식"));
  assert.ok(!g1.includes("졸업식") && g1.includes("종업식")); // 졸업식은 3학년만
  assert.ok(g3.includes("졸업식") && !g3.includes("종업식"));
  assert.ok(!g1.includes("2학기 2회고사")); // 2학년만 본 시험
});

test("방학 D-day: 방학 전에는 시작까지, 방학 중에는 끝까지", () => {
  const events = parseEvents(neisRows(SCHEDULE, "SchoolSchedule"));
  assert.deepEqual(findVacation(events, "2026-12-16"), {
    name: "겨울방학", start: "2027-01-06", end: "2027-02-28", status: "upcoming", days: 21,
  });
  const during = findVacation(events, "2027-02-20");
  assert.equal(during.status, "ongoing");
  assert.equal(during.days, 8);
  assert.equal(findVacation(events, "2027-03-02"), null);
  // 방학식은 방학이 아니다
  assert.equal(findVacation([{ start: "2026-12-30", end: "2026-12-30", name: "방학식" }], "2026-12-16"), null);
});

test("시간표: 같은 교시가 여러 줄이어도 한 번만, 교시 순으로", () => {
  const week = parseTimetable(neisRows(TIMETABLE, "misTimetable"));
  assert.equal(week.length, 5);
  assert.equal(week[0].date, "2026-12-14");
  assert.deepEqual(week[0].periods.map((p) => p.period), [1, 2, 3, 4, 5, 6, 7]);
  assert.equal(week[0].periods[1].subject, "체육");
  assert.equal(week[2].periods[5].subject, "정보");
  // 같은 교시에 다른 과목이면 이어 붙인다
  const mixed = parseTimetable([
    { ALL_TI_YMD: "20261216", PERIO: "1", ITRT_CNTNT: "음악" },
    { ALL_TI_YMD: "20261216", PERIO: "1", ITRT_CNTNT: "미술" },
  ]);
  assert.equal(mixed[0].periods[0].subject, "음악 / 미술");
});

test("반 목록과 학년·반 입력 확인", () => {
  assert.deepEqual(parseClasses(neisRows(CLASS, "classInfo")), { 1: ["1", "2"] });
  assert.deepEqual(parseClasses([{ GRADE: "2", CLASS_NM: "10" }, { GRADE: "2", CLASS_NM: "2" }, { GRADE: "1", CLASS_NM: "1" }]), { 1: ["1"], 2: ["2", "10"] });
  assert.deepEqual(parseGradeClass("1", "3"), { grade: "1", class: "3" });
  assert.equal(parseGradeClass("7", "3"), null);
  assert.equal(parseGradeClass("1", "3&KEY=x"), null);
  assert.equal(parseGradeClass(null, null), null);
});

/** 주소에 따라 예시 응답을 돌려주는 가짜 fetch. 어떤 주소를 불렀는지 기록한다. */
function fakeNeis({ fail = [] } = {}) {
  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(url);
    const service = new URL(url).pathname.split("/").pop();
    if (fail.includes(service)) return { ok: false, status: 500, json: async () => ({}) };
    const body = { mealServiceDietInfo: MEAL, SchoolSchedule: SCHEDULE, misTimetable: TIMETABLE, classInfo: CLASS }[service];
    return { ok: true, json: async () => body ?? { RESULT: { CODE: "INFO-200" } } };
  };
  return { calls, fetchImpl };
}

const SEYEON = { neis_office: "K10", neis_code: "7852025", level: "중학교" };
const NOW = new Date("2026-12-16T01:00:00Z"); // 한국 시간 12월 16일 오전 10시

test("getSchoolLife: 학년·반이 있으면 시간표까지, 없으면 시간표는 빼고", async () => {
  const neis = fakeNeis();
  const life = await getSchoolLife(SEYEON, { grade: "1", class: "1", now: NOW, key: "k", fetchImpl: neis.fetchImpl });
  assert.equal(life.today, "2026-12-16");
  assert.equal(life.available, true);
  assert.equal(life.meals.length, 5);
  assert.equal(life.vacation.days, 21);
  assert.equal(life.exam, null); // 12월 16일 뒤로는 시험이 없다
  assert.equal(life.timetable.grade, "1");
  assert.equal(life.timetable.week.length, 5);
  assert.deepEqual(life.classes, { 1: ["1", "2"] });
  assert.deepEqual(life.errors, []);
  const tt = neis.calls.find((u) => u.includes("misTimetable"));
  assert.match(tt, /TI_FROM_YMD=20261214/);
  assert.match(tt, /GRADE=1/);

  const noClass = fakeNeis();
  const life2 = await getSchoolLife(SEYEON, { now: NOW, key: "k", fetchImpl: noClass.fetchImpl });
  assert.equal(life2.timetable, null);
  assert.ok(!noClass.calls.some((u) => u.includes("Timetable")));
});

test("getSchoolLife: 하나가 실패해도 나머지는 보여 준다", async () => {
  const neis = fakeNeis({ fail: ["mealServiceDietInfo"] });
  const life = await getSchoolLife(SEYEON, { now: NOW, key: "k", fetchImpl: neis.fetchImpl });
  assert.deepEqual(life.meals, []);
  assert.deepEqual(life.errors, ["급식"]);
  assert.equal(life.vacation.name, "겨울방학");
});

test("getSchoolLife: 나이스 코드가 없는 학교는 부르지 않는다", async () => {
  const neis = fakeNeis();
  const life = await getSchoolLife({ level: "중학교" }, { now: NOW, fetchImpl: neis.fetchImpl });
  assert.equal(life.available, false);
  assert.equal(neis.calls.length, 0);
});

test("시험 D-day: 다가오는 시험, 시험 중, 학년별", () => {
  const rows = neisRows(SCHEDULE, "SchoolSchedule"); // 2학기 2회고사(12/1~12/2)는 2학년만
  const g2 = parseEvents(rows, { grade: "2" });
  assert.deepEqual(findExam(g2, "2026-11-20"), {
    name: "2학기 2회고사", start: "2026-12-01", end: "2026-12-02", status: "upcoming", days: 11,
  });
  const during = findExam(g2, "2026-12-01");
  assert.equal(during.status, "ongoing");
  assert.equal(during.days, 1);
  assert.equal(findExam(g2, "2026-12-03"), null); // 끝난 시험은 없음
  assert.equal(findExam(parseEvents(rows, { grade: "1" }), "2026-11-20"), null); // 1학년은 시험 없음
  // 시험이 아닌 '시험' 행사는 건너뛴다
  const ev = [
    { start: "2027-03-05", end: "2027-03-05", name: "시험 결과 발표", holiday: false },
    { start: "2027-03-10", end: "2027-03-10", name: "전국연합학력평가", holiday: false },
  ];
  assert.equal(findExam(ev, "2027-03-02").name, "전국연합학력평가");
});
