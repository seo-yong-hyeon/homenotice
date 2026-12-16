// 앱 기기 등록 (devices / subscriptions 표).
// 앱은 로그인이 없으므로 이 표에 직접 쓰지 못하게 막혀 있고(001_init.sql 의 RLS), 이 서버 API 를 거친다.
// 저장하는 것: Expo 푸시 토큰, 기기 종류, (선택) 학부모/학생, 구독 학교, 학사일정 알림 켬/끔. 그 밖의 개인정보는 받지 않는다.

export const MAX_SCHOOLS = 10; // 한 기기가 구독할 수 있는 학교 수 (형제자매 학교 넉넉히)

const TOKEN_RE = /^(?:ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]{10,200}\]$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Expo 푸시 토큰 모양인지 */
export function isPushToken(v) {
  return typeof v === "string" && TOKEN_RE.test(v);
}

/**
 * 앱이 보낸 등록 정보를 확인하고 정리한다. 이상하면 Error.
 * @returns {{pushToken:string, platform:'ios'|'android'|null, role:'parent'|'student'|null, schoolIds:string[], scheduleAlerts:boolean}}
 */
export function parseRegistration(body) {
  if (!body || typeof body !== "object") throw new Error("등록 정보가 비어 있어요");
  const { pushToken, platform = null, role = null, schoolIds = [], scheduleAlerts = true } = body;
  if (!isPushToken(pushToken)) throw new Error("푸시 토큰 형식이 아니에요");
  if (platform !== null && platform !== "ios" && platform !== "android") throw new Error("기기 종류가 이상해요");
  if (role !== null && role !== "parent" && role !== "student") throw new Error("역할이 이상해요");
  if (typeof scheduleAlerts !== "boolean") throw new Error("학사일정 알림 값이 이상해요");
  if (!Array.isArray(schoolIds)) throw new Error("구독 학교 목록이 이상해요");
  const ids = [...new Set(schoolIds)];
  if (ids.length > MAX_SCHOOLS) throw new Error(`학교는 ${MAX_SCHOOLS}곳까지 고를 수 있어요`);
  if (!ids.every((id) => typeof id === "string" && UUID_RE.test(id))) throw new Error("학교 번호가 이상해요");
  return { pushToken, platform, role, schoolIds: ids, scheduleAlerts };
}

/**
 * 등록(같은 토큰이면 덮어쓰기). 운영 중(active)인 학교만 구독으로 남긴다.
 * @param db service role 로 만든 Supabase 클라이언트 (서버 전용)
 * @returns {Promise<{deviceId:string, schools:number}>}
 */
export async function registerDevice(db, reg, now = new Date()) {
  const check = ({ data, error }, what) => {
    if (error) throw new Error(`${what}: ${error.message}`);
    return data;
  };
  const row = { push_token: reg.pushToken, platform: reg.platform, role: reg.role, last_seen_at: now.toISOString() };
  const save = (r) => db.from("devices").upsert(r, { onConflict: "push_token" }).select("id").single();
  let res = await save({ ...row, schedule_alerts: reg.scheduleAlerts !== false });
  // 007_schedule_alerts.sql 을 아직 실행하지 않았으면 그 칸 없이 저장한다(알림 등록이 멈추지 않게).
  if (res.error && /schedule_alerts/.test(res.error.message || "")) res = await save(row);
  const device = check(res, "기기 저장");
  const active = reg.schoolIds.length
    ? check(await db.from("schools").select("id").in("id", reg.schoolIds).eq("status", "active"), "학교 확인").map((s) => s.id)
    : [];
  // 빠진 학교 구독은 지우고, 새 학교는 넣는다
  let del = db.from("subscriptions").delete().eq("device_id", device.id);
  if (active.length) del = del.not("school_id", "in", `(${active.join(",")})`);
  check(await del, "구독 정리");
  if (active.length) {
    check(
      await db
        .from("subscriptions")
        .upsert(active.map((school_id) => ({ device_id: device.id, school_id })), { onConflict: "device_id,school_id", ignoreDuplicates: true }),
      "구독 저장",
    );
  }
  return { deviceId: device.id, schools: active.length };
}

/** 알림 끄기: 토큰을 지운다(구독도 함께 지워짐) */
export async function unregisterDevice(db, pushToken) {
  if (!isPushToken(pushToken)) throw new Error("푸시 토큰 형식이 아니에요");
  const { error } = await db.from("devices").delete().eq("push_token", pushToken);
  if (error) throw new Error(`기기 삭제: ${error.message}`);
}
