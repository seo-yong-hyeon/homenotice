// 운영자가 직접 쓰는 학교 공지 (supabase/migrations/006_school_notices.sql)
//
// 공지는 홈페이지에서 모은 글과 같은 posts 표에 저장한다(source = 'manual').
// 그래서 앱 목록·알림·못 보낸 알림 다시 보내기를 그대로 쓰고, 앱을 고치지 않아도 목록에 보인다.
// 공지 내용은 앱의 "원문 보기"가 여는 웹 페이지(/n/글번호)에서 보여 준다.
// 개인정보를 받지 않는다: 제목·내용만 저장하고, 누가 읽었는지는 기록하지 않는다.
import { randomUUID } from "node:crypto";
import { appMode, env, supabaseConfig } from "./config.js";

export const NOTICE_TITLE_MAX = 100;
export const NOTICE_BODY_MAX = 2000;
/** packages/core 의 MANUAL_PREFIX 와 같아야 한다(수집 서버가 이 앞말로 공지를 알아봄) */
export const MANUAL_PREFIX = "manual:";
/** 앱 목록과 웹에서 보이는 말머리 */
export const NOTICE_CATEGORY = "공지";

/**
 * 운영자가 쓴 제목·내용을 확인하고 다듬는다. 이상하면 Error(화면에 그대로 보여 줄 문장).
 * @returns {{title:string, body:string}}
 */
export function parseNotice({ title, body } = {}) {
  const t = String(title ?? "").replace(/\s+/g, " ").trim();
  const b = String(body ?? "").replace(/\r\n?/g, "\n").replace(/[ \t]+$/gm, "").trim();
  if (!t) throw new Error("공지 제목을 써 주세요.");
  if ([...t].length > NOTICE_TITLE_MAX) throw new Error(`공지 제목은 ${NOTICE_TITLE_MAX}자까지 쓸 수 있어요.`);
  if (!b) throw new Error("공지 내용을 써 주세요.");
  if ([...b].length > NOTICE_BODY_MAX) throw new Error(`공지 내용은 ${NOTICE_BODY_MAX}자까지 쓸 수 있어요.`);
  return { title: t, body: b };
}

/** 한국 시각 기준 오늘 날짜 'YYYY-MM-DD' (posts.posted_at) */
export function kstToday(now = new Date()) {
  return new Date(now.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10);
}

/** 새 공지 행 (id·url 은 저장소가 채운다) */
export function newNoticeRow({ schoolId, title, body, now = new Date() }) {
  return {
    board_id: null,
    school_id: schoolId,
    source: "manual",
    external_id: `${MANUAL_PREFIX}${randomUUID()}`,
    title,
    body,
    category: NOTICE_CATEGORY,
    posted_at: kstToday(now),
    attachments: [],
    notify: true,
    push_pending: false,
    hidden: false,
  };
}

/** 공지 내용을 보여 주는 웹 페이지 주소 */
export function noticeUrl(origin, id) {
  return `${String(origin).replace(/\/+$/, "")}/n/${id}`;
}

/** 요청 머리말(headers)로 이 사이트의 주소(https://...)를 알아낸다 */
export function originFromHeaders(h) {
  const host = h.get("x-forwarded-host") || h.get("host");
  if (!host) throw new Error("사이트 주소를 알 수 없어요.");
  const proto = h.get("x-forwarded-proto") || (/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) ? "http" : "https");
  return `${proto.split(",")[0].trim()}://${host}`;
}

/** 데이터베이스에 006 을 아직 실행하지 않아 생기는 오류를 알아듣기 쉽게 바꾼다 */
export function explainNoticeError(e) {
  const msg = String(e?.message || e);
  if (/column .*(source|body).* does not exist|null value in column "board_id"|Could not find the '(source|body)' column/i.test(msg)) {
    return "데이터베이스에 공지 기능이 아직 없어요. Supabase SQL Editor 에서 supabase/migrations/006_school_notices.sql 을 먼저 실행해 주세요.";
  }
  return msg;
}

/** 공지인가 (posts 행) */
export function isNoticeRow(p) {
  return p?.source === "manual" || String(p?.external_id ?? "").startsWith(MANUAL_PREFIX);
}

/**
 * 공지 알림 보내기. Supabase 모드에서만 실제로 보낸다(개발용 모드는 저장만).
 * 발송이 통째로 실패하면 notified_at 이 남지 않으므로, 부른 쪽이 push_pending 을 켜서 수집 서버가 다시 보내게 한다.
 * @param {{id:number, school_id:string, title:string, url:string}} post
 * @param {{name:string}} school
 * @param {object} [deps] 테스트에서 바꿔 끼우는 부분 { mode, config, loadCore }
 * @returns {Promise<{sent:boolean, devices?:number, delivered?:number, failed?:number, errors?:string[], reason?:string}>}
 */
export async function sendNoticePush(post, school, deps = {}) {
  const mode = (deps.mode ?? appMode)();
  if (mode !== "supabase") return { sent: false, reason: "개발용 모드라 알림은 보내지 않았어요." };
  const config = (deps.config ?? supabaseConfig)();
  const core = await (deps.loadCore ?? loadCore)();
  const store = core.createSupabaseStore({ url: config.url, serviceRoleKey: config.serviceKey });
  const push = core.createExpoPush({ accessToken: env("EXPO_ACCESS_TOKEN") ?? undefined });
  const alerts = [{ id: post.id, schoolId: post.school_id, schoolName: school.name, title: post.title, url: post.url, kind: "notice" }];
  const r = await core.notifyNewPosts({ store, push, alerts });
  return { sent: r.notifiedPosts > 0, devices: r.devices, delivered: r.sent, failed: r.failed, errors: r.errors };
}

async function loadCore() {
  const [main, supa] = await Promise.all([import("@homenotice/core"), import("@homenotice/core/supabase")]);
  return { notifyNewPosts: main.notifyNewPosts, createExpoPush: main.createExpoPush, createSupabaseStore: supa.createSupabaseStore };
}
