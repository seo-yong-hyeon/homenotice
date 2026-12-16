// 학사일정 자동 알림
//
// 매일 저녁(한국 시간 18~21시) Supabase Cron 이 /api/cron/schedule 을 부르면, 학교마다 하루에 한 번:
//   1) 나이스 학사일정을 새로 받아
//   2) "내일" 알아 둘 일(학교 안 가는 날·방학 시작·개학·시험 시작·체험학습 같은 큰 행사)을 찾고
//   3) 어제 저장해 둔 일정과 비교해 바뀐 것(앞으로 30일 안)을 찾아
//   4) 둘 중 하나라도 있으면 그 학교 구독 기기 중 "학사일정 알림"을 켠 기기에 알림을 하나 보낸다.
//
// 알림 폭탄 방지: 학교마다 하루 한 번만(schedule_alert_runs 표), 처음 보는 학교는 일정만 저장하고 변경 알림은 보내지 않는다(baseline).
// 학년별 행사는 "2학년 1회고사"처럼 학년을 글에 적는다(서버는 기기의 학년을 모른다).
// 표: supabase/migrations/007_schedule_alerts.sql
import { addDays, daysBetween, fetchScheduleRows, isExam, kstDate, parseEvents } from "./school-life.js";

/** 알림을 보내는 시간대(한국 시간, 18시 이상 21시 미만) */
export const ALERT_HOURS = { from: 18, to: 21 };
/** 한 번 부를 때 처리하는 학교 수 (버셀 함수 60초 안에 끝나도록) */
export const SCHOOLS_PER_RUN = 5;
/** 바뀐 일정을 알려 주는 범위(오늘부터 며칠 안) */
export const CHANGE_WINDOW_DAYS = 30;
/** 한 번에 이보다 많이 바뀌면 하나하나 적지 않고 "여러 일정이 바뀌었어요" */
export const MAX_LISTED_CHANGES = 3;
const BODY_MAX = 120;

/** 미리 알려 줄 만한 행사(학교 안 가는 날·시험·방학 말고) */
/** 미리 알려 줄 만한 행사(학교 안 가는 날·시험·방학 말고). '목향제' 같은 학교 축제 이름(○○제)도 */
const NOTABLE = /체험|수련|수학여행|축제|체육대회|운동회|졸업식|입학식|방학식|종업식|개학식|단축|등교|소풍|현장학습|공개수업|학부모|건강검진|예방접종|^[가-힣]{2,3}제$/;
const VACATION = (name) => /방학/.test(name) && !/방학식/.test(name);

/** 나이스 일정에 없을 때도 쉬는 날로 보는 양력 공휴일 (개학일 계산용) */
const FIXED_HOLIDAYS = new Set(["01-01", "03-01", "05-05", "06-06", "08-15", "10-03", "10-09", "12-25"]);

export function kstHour(now = new Date()) {
  return new Date(now.getTime() + 9 * 3600_000).getUTCHours();
}

export function isAlertTime(now = new Date()) {
  const h = kstHour(now);
  return h >= ALERT_HOURS.from && h < ALERT_HOURS.to;
}

function weekday(ymd) {
  return new Date(`${ymd}T00:00:00Z`).getUTCDay();
}

/** '2026-12-23' → '12월 23일' */
export function md(ymd) {
  const [, m, d] = ymd.split("-").map(Number);
  return `${m}월 ${d}일`;
}

const gradeText = (e) => (e.grades?.length ? ` (${e.grades.join("·")}학년)` : "");

/**
 * 내일 알아 둘 일. 내일이 토·일이면 없음(월요일 일은 일요일 저녁에 알린다).
 * @param events parseEvents 결과 (학년을 고르지 않은 것)
 * @returns {{ target:string, items:string[] } | null}
 */
export function tomorrowAlert(events, today) {
  const target = addDays(today, 1);
  const wd = weekday(target);
  if (wd === 0 || wd === 6) return null;
  const items = [];
  const on = (e) => e.start <= target && target <= e.end;
  const startsOn = (e) => e.start === target;

  // 1) 학교 안 가는 날 (재량휴업일·개교기념일 등. 공휴일과 방학은 빼고)
  for (const e of events) {
    if (on(e) && e.closed && !VACATION(e.name)) items.push(`학교 안 가요 (${e.name})`);
  }
  // 2) 방학 시작
  for (const e of events) {
    if (startsOn(e) && VACATION(e.name)) items.push(`${e.name} 시작 · ${md(e.end)}까지`);
  }
  // 3) 개학: 방학이 끝나고(사이에 주말·공휴일만 있고) 내일이 첫날
  const dayOff = (ymd) => {
    const w = weekday(ymd);
    return w === 0 || w === 6 || FIXED_HOLIDAYS.has(ymd.slice(5)) || events.some((x) => x.holiday && x.start <= ymd && ymd <= x.end);
  };
  for (const e of events) {
    if (!VACATION(e.name) || e.end >= target) continue;
    const gap = daysBetween(e.end, target);
    let onlyOff = gap >= 1 && gap <= 4;
    for (let i = 1; onlyOff && i < gap; i++) onlyOff = dayOff(addDays(e.end, i));
    if (onlyOff && !dayOff(target)) items.push(`개학해요 (${e.name} 끝)`);
  }
  // 4) 시험 시작
  for (const e of events) {
    if (!startsOn(e) || !isExam(e.name)) continue;
    const days = daysBetween(e.start, e.end) + 1;
    items.push(`${e.name} 시작${gradeText(e)}${days > 1 ? ` · ${days}일간` : ""}`);
  }
  // 5) 큰 행사
  for (const e of events) {
    if (startsOn(e) && !e.closed && !isExam(e.name) && !VACATION(e.name) && NOTABLE.test(e.name)) {
      items.push(`${e.name}${gradeText(e)}`);
    }
  }
  const unique = [...new Set(items)];
  return unique.length ? { target, items: unique } : null;
}

/**
 * 저장해 둔 일정(prev)과 새 일정(next)을 비교해 앞으로 30일 안에 바뀐 것.
 * 둘 다 오늘 뒤에 시작하는 행사만 본다(어제 받은 것은 오늘 행사의 시작일이 잘려 있을 수 있어서).
 * @returns {{type:'moved'|'added'|'removed', name, from?, to?, date?}[] | [{type:'many', count}]}
 */
export function diffSchedule(prev, next, today) {
  const horizon = addDays(today, 59); // 어제 받은 일정도 여기까지는 들어 있다
  const pick = (list) => list.filter((e) => e.start > today && e.start <= horizon);
  const key = (e) => `${e.name}\u0000${e.start}`;
  const P = pick(prev);
  const N = pick(next);
  const pKeys = new Set(P.map(key));
  const nKeys = new Set(N.map(key));
  const removed = P.filter((e) => !nKeys.has(key(e)));
  const added = N.filter((e) => !pKeys.has(key(e)));

  const changes = [];
  for (const r of removed) {
    const i = added.findIndex((a) => a.name === r.name);
    if (i >= 0) {
      changes.push({ type: "moved", name: r.name, from: r.start, to: added[i].start });
      added.splice(i, 1);
    } else changes.push({ type: "removed", name: r.name, date: r.start });
  }
  for (const a of added) changes.push({ type: "added", name: a.name, date: a.start });

  const limit = addDays(today, CHANGE_WINDOW_DAYS);
  const near = changes.filter((c) => [c.from, c.to, c.date].some((d) => d && d <= limit));
  near.sort((a, b) => (a.to ?? a.date ?? "").localeCompare(b.to ?? b.date ?? ""));
  return near.length > MAX_LISTED_CHANGES ? [{ type: "many", count: near.length }] : near;
}

function changeText(c) {
  if (c.type === "moved") return `${c.name} ${md(c.from)} → ${md(c.to)}`;
  if (c.type === "added") return `${c.name} 추가 (${md(c.date)})`;
  if (c.type === "removed") return `${c.name} 빠짐 (${md(c.date)})`;
  return `일정 ${c.count}건이 바뀌었어요`;
}

function cut(s, max = BODY_MAX) {
  return [...s].length > max ? [...s].slice(0, max - 1).join("") + "…" : s;
}

/**
 * 알림 문구. 내일 일정과 바뀐 일정이 함께 있으면 하나로 묶는다.
 * @returns {{title, body, data} | null}
 */
export function buildScheduleMessage(school, day, changes) {
  const name = school?.name || "학교";
  const data = { type: "schedule", schoolId: school?.id };
  if (day && changes.length) {
    return {
      title: `${name} 내일 일정 · 일정 변경`,
      body: cut(`내일: ${day.items.join(" · ")} / 바뀐 일정: ${changes.map(changeText).join(" · ")}`),
      data,
    };
  }
  if (day) return { title: `${name} 내일 일정`, body: cut(day.items.join(" · ")), data };
  if (changes.length) return { title: `${name} 학사일정 변경`, body: cut(changes.map(changeText).join(" · ")), data };
  return null;
}

/** 저장할 때는 비교에 필요한 것만 */
const slim = (events) => events.map((e) => ({ name: e.name, start: e.start, end: e.end }));

/**
 * 한 번 실행: 아직 오늘 처리하지 않은 학교를 SCHOOLS_PER_RUN 곳까지.
 * @param {object} args
 * @param {ReturnType<typeof createScheduleDb>} args.db
 * @param {{send:Function}} args.push  @homenotice/core 의 createExpoPush()
 * @param {Date} [args.now]
 * @param {boolean} [args.force] 시간대와 상관없이 실행(시험용)
 * @param {typeof fetch} [args.fetchImpl]  나이스 호출(테스트에서 바꿈)
 */
export async function runScheduleAlerts({ db, push, now = new Date(), force = false, fetchImpl, key, limit = SCHOOLS_PER_RUN, log = () => {} }) {
  if (!force && !isAlertTime(now)) return { ok: true, skipped: "알림 시간(18~21시)이 아니에요" };
  const today = kstDate(now);
  const summary = { ok: true, today, schools: 0, alerts: 0, devices: 0, sent: 0, failed: 0, removedTokens: 0, errors: [] };

  let done;
  try {
    done = await db.listRunSchoolIds(today);
  } catch (e) {
    if (/schedule_alert_runs|does not exist|schema cache/i.test(String(e?.message))) {
      return { ok: false, skipped: "Supabase 에서 007_schedule_alerts.sql 을 먼저 실행해 주세요" };
    }
    throw e;
  }
  const schools = (await db.listActiveSchools()).filter((s) => s.neis_office && s.neis_code && !done.has(s.id));
  summary.remaining = Math.max(0, schools.length - limit);

  for (const s of schools.slice(0, limit)) {
    try {
      const rows = await fetchScheduleRows(s, addDays(today, -7), addDays(today, 60), { key, fetchImpl });
      const events = parseEvents(rows);
      if (!(await db.claimRun(s.id, today))) continue; // 다른 실행이 먼저 처리함
      summary.schools++;
      const day = tomorrowAlert(events, today);
      const prev = await db.getSnapshot(s.id);
      // 처음 보는 학교(저장한 일정 없음)는 비교하지 않는다. 나이스가 잠깐 빈 응답을 주면 비교·저장하지 않는다.
      const changes = prev?.events?.length && events.length ? diffSchedule(prev.events, events, today) : [];
      if (events.length) await db.saveSnapshot(s.id, slim(events), today);

      const msg = buildScheduleMessage(s, day, changes);
      let sent = 0;
      if (msg) {
        summary.alerts++;
        const tokens = await db.listAlertTokens(s.id);
        summary.devices += tokens.length;
        if (tokens.length) {
          const messages = tokens.map((to) => ({ to, sound: "default", priority: "high", channelId: "default", ...msg }));
          const res = await push.send(messages);
          sent = res.tickets.filter((t) => t.status === "ok").length;
          summary.sent += sent;
          summary.failed += res.tickets.length - sent;
          summary.errors.push(...res.errors);
          if (res.invalidTokens.length) {
            await db.deleteDevicesByTokens(res.invalidTokens);
            summary.removedTokens += res.invalidTokens.length;
          }
        }
        log(`${s.name}: ${msg.title} — ${msg.body} (기기 ${tokens.length}대, 성공 ${sent})`);
      }
      await db.finishRun(s.id, today, { day: day?.items ?? [], changes, sent });
    } catch (e) {
      summary.errors.push(`${s.name}: ${e?.message || e}`);
      log(`${s.name}: 실패 ${e?.message || e}`);
    }
  }
  return summary;
}

/**
 * Supabase 로 만든 저장소 (service role 클라이언트, 서버 전용).
 * 표: schedule_alert_runs, school_schedules, devices.schedule_alerts (007_schedule_alerts.sql)
 */
export function createScheduleDb(client) {
  const check = ({ data, error }, what) => {
    if (error) throw new Error(`${what}: ${error.message}`);
    return data;
  };
  const PAGE = 1000;
  return {
    async listRunSchoolIds(day) {
      const rows = check(await client.from("schedule_alert_runs").select("school_id").eq("run_date", day), "오늘 처리한 학교");
      return new Set(rows.map((r) => r.school_id));
    },
    async listActiveSchools() {
      return check(await client.from("schools").select("id, name, neis_office, neis_code").eq("status", "active"), "학교 목록");
    },
    /** 오늘 이 학교를 맡는다. 이미 누가 맡았으면 false */
    async claimRun(schoolId, day) {
      const { error } = await client.from("schedule_alert_runs").insert({ school_id: schoolId, run_date: day });
      if (!error) return true;
      if (error.code === "23505") return false; // 이미 있음
      throw new Error(`처리 기록: ${error.message}`);
    },
    async finishRun(schoolId, day, result) {
      check(await client.from("schedule_alert_runs").update({ result }).eq("school_id", schoolId).eq("run_date", day), "처리 결과");
    },
    async getSnapshot(schoolId) {
      return check(await client.from("school_schedules").select("events, fetched_on").eq("school_id", schoolId).maybeSingle(), "저장한 일정");
    },
    async saveSnapshot(schoolId, events, day) {
      check(
        await client.from("school_schedules").upsert({ school_id: schoolId, events, fetched_on: day, updated_at: new Date().toISOString() }),
        "일정 저장",
      );
    },
    /** 이 학교를 구독하고 학사일정 알림을 켠 기기의 푸시 토큰 */
    async listAlertTokens(schoolId) {
      const out = [];
      for (let from = 0; ; from += PAGE) {
        const rows = check(
          await client
            .from("subscriptions")
            .select("device_id, devices!inner(push_token, schedule_alerts)")
            .eq("school_id", schoolId)
            .eq("devices.schedule_alerts", true)
            .order("device_id")
            .range(from, from + PAGE - 1),
          "구독 기기",
        );
        out.push(...rows.map((r) => r.devices?.push_token).filter((t) => /^Expo(nent)?PushToken\[/.test(t || "")));
        if (rows.length < PAGE) break;
      }
      return out;
    },
    async deleteDevicesByTokens(tokens) {
      for (let i = 0; i < tokens.length; i += 100) {
        check(await client.from("devices").delete().in("push_token", tokens.slice(i, i + 100)), "기기 정리");
      }
    },
  };
}
