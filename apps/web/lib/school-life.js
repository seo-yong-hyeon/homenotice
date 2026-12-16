// 학교생활 정보: 급식·학사일정(방학 D-day)·시간표.
// 나이스 교육정보 개방포털에서 서버가 대신 받아 앱이 쓰기 좋은 모양으로 바꿔 준다.
// 앱은 학교 id(와 기기에만 저장한 학년·반)만 보내고, 나이스 코드·학교마다 다른 처리는 여기서 한다.
// 받는 정보는 모두 나이스에 공개된 학교 정보이며 개인정보는 없다.

const HUB = "https://open.neis.go.kr/hub";

/** 학교급 → 나이스 시간표 서비스 이름 */
const TIMETABLE_SERVICE = {
  초등학교: "elsTimetable",
  중학교: "misTimetable",
  고등학교: "hisTimetable",
  특수학교: "spsTimetable",
};

/** 학년별 행사 여부 칸 (나이스 학사일정) */
const GRADE_FLAG = {
  1: "ONE_GRADE_EVENT_YN",
  2: "TW_GRADE_EVENT_YN",
  3: "THREE_GRADE_EVENT_YN",
  4: "FR_GRADE_EVENT_YN",
  5: "FIV_GRADE_EVENT_YN",
  6: "SIX_GRADE_EVENT_YN",
};

// ---------- 날짜 도우미 (모두 'YYYY-MM-DD' 문자열, 한국 시간 기준) ----------

/** 한국 시간 오늘 'YYYY-MM-DD' */
export function kstDate(now = new Date()) {
  return new Date(now.getTime() + 9 * 3600_000).toISOString().slice(0, 10);
}

export function addDays(ymd, n) {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** 두 날짜 사이 날 수 (b - a) */
export function daysBetween(a, b) {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

/** 0=일 … 6=토 */
function weekday(ymd) {
  return new Date(`${ymd}T00:00:00Z`).getUTCDay();
}

/** '20261216' → '2026-12-16' */
function fromNeis(s) {
  const v = String(s || "");
  return /^\d{8}$/.test(v) ? `${v.slice(0, 4)}-${v.slice(4, 6)}-${v.slice(6, 8)}` : null;
}

/** '2026-12-16' → '20261216' */
function toNeis(ymd) {
  return ymd.replaceAll("-", "");
}

/** 이번 주 월요일~금요일. 토·일이면 다음 주. */
export function schoolWeek(today) {
  const wd = weekday(today);
  const monday = wd === 0 ? addDays(today, 1) : wd === 6 ? addDays(today, 2) : addDays(today, 1 - wd);
  return { from: monday, to: addDays(monday, 4) };
}

/** 학년도: 3월에 바뀐다 (2027년 1월은 2026학년도) */
export function schoolYear(today) {
  const [y, m] = today.split("-").map(Number);
  return m < 3 ? y - 1 : y;
}

// ---------- 나이스 응답 읽기 ----------

/** 나이스 JSON → 행 목록. "자료 없음"(INFO-200)은 빈 목록, 그 밖의 오류는 던진다. */
export function neisRows(json, service) {
  if (json?.RESULT?.CODE === "INFO-200") return [];
  if (json?.RESULT?.CODE && json.RESULT.CODE !== "INFO-000") {
    throw new Error(`나이스 오류: ${json.RESULT.MESSAGE || json.RESULT.CODE}`);
  }
  const block = json?.[service];
  if (!Array.isArray(block)) return [];
  const result = (block[0]?.head || []).find((h) => h.RESULT)?.RESULT;
  if (result && result.CODE !== "INFO-000") throw new Error(`나이스 오류: ${result.MESSAGE || result.CODE}`);
  return block[1]?.row || [];
}

/** "차돌박이숙주볶음 (5.6.13.16)" → { name, allergy: "5.6.13.16" } */
function parseDish(raw) {
  const text = String(raw || "")
    .replace(/<[^>]*>/g, "")
    .replace(/&amp;/g, "&")
    .trim();
  const m = text.match(/^(.*?)\s*\(([\d.\s]+)\)\s*$/);
  const name = (m ? m[1] : text).replace(/[*#]+$/g, "").trim();
  const allergy = m ? m[2].replace(/\s+/g, "").replace(/\.+$/, "") : "";
  return name ? { name, allergy } : null;
}

/** 급식 행들 → [{ date, meal:'중식', dishes:[{name, allergy}], kcal }] (날짜·끼니 순) */
export function parseMeals(rows) {
  return rows
    .map((r) => ({
      date: fromNeis(r.MLSV_YMD),
      meal: r.MMEAL_SC_NM || "급식",
      order: Number(r.MMEAL_SC_CODE) || 9,
      dishes: String(r.DDISH_NM || "")
        .split(/<br\s*\/?>/i)
        .map(parseDish)
        .filter(Boolean),
      kcal: (String(r.CAL_INFO || "").match(/[\d.]+/) || [null])[0],
    }))
    .filter((m) => m.date && m.dishes.length)
    .sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order)
    .map(({ order, ...m }) => m);
}

/** 학사일정에서 화면에 보일 필요가 없는 행사(매주 반복) */
const SKIP_EVENT = /^(토요휴업일|일요일)$/;

/** 행사를 하는 학년 목록. 모든 학년이면 null. 예: 3학년만 → ['3'] */
function eventGrades(row) {
  const entries = Object.entries(GRADE_FLAG).map(([g, col]) => [g, row[col]]);
  if (!entries.some(([, v]) => v === "N")) return null;
  const yes = entries.filter(([, v]) => v === "Y").map(([g]) => g);
  return yes.length ? yes : null;
}

/**
 * 학사일정 행들 → 연속된 같은 행사를 묶은 목록 [{ start, end, name, holiday, closed, grades }]
 *   holiday: 쉬는 날(휴업일·공휴일), closed: 학교가 정한 휴업일(재량휴업일·방학 등. 공휴일은 아님)
 *   grades: 일부 학년만 하는 행사면 그 학년들(['2']), 모든 학년이면 null
 * grade 를 주면 그 학년이 하지 않는 행사(해당 학년 칸이 'N')는 뺀다.
 */
export function parseEvents(rows, { grade } = {}) {
  const flag = GRADE_FLAG[grade];
  const days = rows
    .map((r) => ({
      date: fromNeis(r.AA_YMD),
      name: String(r.EVENT_NM || "").trim(),
      holiday: /휴업일|공휴일/.test(r.SBTR_DD_SC_NM || ""),
      closed: /휴업일/.test(r.SBTR_DD_SC_NM || ""),
      grades: eventGrades(r),
      skipForGrade: flag ? r[flag] === "N" : false,
    }))
    .filter((e) => e.date && e.name && !SKIP_EVENT.test(e.name) && !e.skipForGrade)
    .sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name, "ko"));

  // 같은 이름이 날마다 이어지면(겨울방학 1/6, 1/7, …) 하나로 묶는다. 주말·공휴일로 하루이틀 끊긴 것도 잇는다.
  const events = [];
  const open = new Map(); // 이름 → 지금 묶는 중인 행사
  for (const d of days) {
    const cur = open.get(d.name);
    if (cur && daysBetween(cur.end, d.date) <= 3) {
      cur.end = d.date;
      continue;
    }
    const ev = { start: d.date, end: d.date, name: d.name, holiday: d.holiday, closed: d.closed, grades: d.grades };
    events.push(ev);
    open.set(d.name, ev);
  }
  return events.sort((a, b) => a.start.localeCompare(b.start));
}

/**
 * 방학 D-day. 방학 중이면 끝나는 날을, 아니면 다가오는 방학 시작일을 알려 준다.
 * @returns {{name, start, end, status:'upcoming'|'ongoing', days:number} | null}
 *   days: upcoming 이면 시작까지 남은 날, ongoing 이면 방학이 끝나기까지 남은 날
 */
export function findVacation(events, today) {
  const vac = events.filter((e) => /방학/.test(e.name) && !/방학식/.test(e.name) && e.end >= today);
  if (!vac.length) return null;
  const v = vac[0];
  if (v.start <= today) return { name: v.name, start: v.start, end: v.end, status: "ongoing", days: daysBetween(today, v.end) };
  return { name: v.name, start: v.start, end: v.end, status: "upcoming", days: daysBetween(today, v.start) };
}

/** 시험으로 보는 행사 이름: 1회고사·기말고사·중간고사·모의고사·학력평가·졸업시험 등 */
const EXAM = /고사|시험|학력평가|모의평가/;
/** 이름에 '시험'이 있어도 시험이 아닌 것(감독·결과 안내 등) */
const NOT_EXAM = /감독|결과|발표|성적|확인|준비|원서/;

/**
 * 시험 D-day. 시험 중이면 끝나는 날을, 아니면 다가오는 시험 시작일을 알려 준다.
 * events 는 parseEvents 결과(학년을 골랐으면 그 학년 시험만 들어 있다).
 * @returns {{name, start, end, status:'upcoming'|'ongoing', days:number} | null}
 */
/** 시험 행사인가 */
export function isExam(name) {
  return EXAM.test(name) && !NOT_EXAM.test(name);
}

export function findExam(events, today) {
  const e = events.find((x) => isExam(x.name) && x.end >= today);
  if (!e) return null;
  if (e.start <= today) return { name: e.name, start: e.start, end: e.end, status: "ongoing", days: daysBetween(today, e.end) };
  return { name: e.name, start: e.start, end: e.end, status: "upcoming", days: daysBetween(today, e.start) };
}

/** 시간표 행들 → [{ date, periods:[{ period, subject }] }] (같은 교시가 여러 줄이면 한 번만, 다르면 "/"로 잇는다) */
export function parseTimetable(rows) {
  const byDate = new Map();
  for (const r of rows) {
    const date = fromNeis(r.ALL_TI_YMD);
    const period = Number(r.PERIO);
    const subject = String(r.ITRT_CNTNT || "").replace(/^-+$/, "").trim();
    if (!date || !period || !subject) continue;
    const day = byDate.get(date) || new Map();
    const list = day.get(period) || [];
    if (!list.includes(subject)) list.push(subject);
    day.set(period, list);
    byDate.set(date, day);
  }
  return [...byDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, day]) => ({
      date,
      periods: [...day.entries()].sort(([a], [b]) => a - b).map(([period, list]) => ({ period, subject: list.join(" / ") })),
    }));
}

/** 반 정보 행들 → { "1": ["1","2"], "2": [...] } (숫자 순) */
export function parseClasses(rows) {
  const out = {};
  for (const r of rows) {
    const g = String(r.GRADE || "").trim();
    const c = String(r.CLASS_NM || "").trim();
    if (!g || !c) continue;
    (out[g] ||= []).includes(c) || out[g].push(c);
  }
  const num = (a, b) => (Number(a) || 0) - (Number(b) || 0) || a.localeCompare(b, "ko");
  return Object.fromEntries(Object.keys(out).sort(num).map((g) => [g, out[g].sort(num)]));
}

/** 앱이 보낸 학년·반 확인. 이상하면 null (시간표 없이 나머지만 돌려준다). */
export function parseGradeClass(grade, klass) {
  const g = String(grade ?? "").trim();
  const c = String(klass ?? "").trim();
  if (!/^[1-6]$/.test(g) || !/^[0-9A-Za-z가-힣]{1,10}$/.test(c)) return null;
  return { grade: g, class: c };
}

// ---------- 나이스 호출 ----------

/**
 * 나이스 서비스 하나 호출.
 * revalidate: Next.js 가 이 초만큼 응답을 저장해 두고 다시 쓴다(나이스에 같은 요청을 자꾸 보내지 않게).
 */
async function callNeis(service, params, { key, fetchImpl, revalidate }) {
  const q = new URLSearchParams({ Type: "json", pIndex: "1", pSize: "1000", ...params });
  if (key) q.set("KEY", key);
  const res = await fetchImpl(`${HUB}/${service}?${q}`, {
    signal: AbortSignal.timeout(10000),
    next: { revalidate },
  });
  if (!res.ok) throw new Error(`나이스 응답 ${res.status}`);
  return neisRows(await res.json(), service);
}

/**
 * 학사일정 원본 행 (학사일정 자동 알림용, lib/schedule-alerts.js).
 * 저장해 둔 응답을 쓰지 않고 늘 새로 받는다(바뀐 일정을 알아채야 하므로).
 */
export async function fetchScheduleRows(school, from, to, { key = process.env.NEIS_API_KEY, fetchImpl = fetch } = {}) {
  return callNeis(
    "SchoolSchedule",
    { ATPT_OFCDC_SC_CODE: school.neis_office, SD_SCHUL_CODE: school.neis_code, AA_FROM_YMD: toNeis(from), AA_TO_YMD: toNeis(to) },
    { key, fetchImpl, revalidate: 0 },
  );
}

/** 하나가 실패해도 나머지는 보여 주도록, 실패하면 fallback 을 돌려주고 오류 이름을 남긴다. */
async function safe(label, fn, fallback, errors) {
  try {
    return await fn();
  } catch (e) {
    errors.push(label);
    console.warn(`[school-life] ${label} 실패:`, e?.message || e);
    return fallback;
  }
}

/**
 * 학교 한 곳의 학교생활 정보.
 * @param school  schools 표의 행 (neis_office, neis_code, level 필요)
 * @param opts.grade, opts.class  시간표용(기기에만 저장된 값). 없으면 시간표는 null.
 * @returns {{ today, meals, events, vacation, exam, timetable, classes, errors }}
 */
export async function getSchoolLife(school, { grade, class: klass, now = new Date(), key = process.env.NEIS_API_KEY, fetchImpl = fetch } = {}) {
  const today = kstDate(now);
  const errors = [];
  if (!school?.neis_office || !school?.neis_code) {
    return { today, available: false, meals: [], events: [], vacation: null, exam: null, timetable: null, classes: {}, errors };
  }
  const base = { ATPT_OFCDC_SC_CODE: school.neis_office, SD_SCHUL_CODE: school.neis_code };
  const ctx = (revalidate) => ({ key, fetchImpl, revalidate });
  const gc = parseGradeClass(grade, klass);
  const week = schoolWeek(today);
  const service = TIMETABLE_SERVICE[school.level] || null;

  const [meals, events, classes, timetable] = await Promise.all([
    // 급식: 오늘부터 일주일 (3시간 저장)
    safe("급식", async () => parseMeals(await callNeis("mealServiceDietInfo", { ...base, MLSV_FROM_YMD: toNeis(today), MLSV_TO_YMD: toNeis(addDays(today, 7)) }, ctx(3 * 3600))), [], errors),
    // 학사일정: 오늘부터 7개월 — 다음 방학까지 넉넉히 (6시간 저장)
    safe("학사일정", async () => parseEvents(await callNeis("SchoolSchedule", { ...base, AA_FROM_YMD: toNeis(today), AA_TO_YMD: toNeis(addDays(today, 213)) }, ctx(6 * 3600)), { grade: gc?.grade }), [], errors),
    // 반 목록: 학년·반 고르기용 (하루 저장)
    safe("반 목록", async () => parseClasses(await callNeis("classInfo", { ...base, AY: String(schoolYear(today)) }, ctx(24 * 3600))), {}, errors),
    // 시간표: 학년·반을 골랐을 때만, 이번 주 (1시간 저장)
    gc && service
      ? safe("시간표", async () => ({ ...gc, week: parseTimetable(await callNeis(service, { ...base, GRADE: gc.grade, CLASS_NM: gc.class, TI_FROM_YMD: toNeis(week.from), TI_TO_YMD: toNeis(week.to) }, ctx(3600))) }), null, errors)
      : null,
  ]);

  return { today, available: true, meals, events, vacation: findVacation(events, today), exam: findExam(events, today), timetable, classes, errors };
}
