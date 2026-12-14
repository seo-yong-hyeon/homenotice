// Expo 푸시 알림 발송
//
//   createExpoPush({ fetch, accessToken })  → { send(messages) } : Expo 서버에 100개씩 묶어 보낸다
//   notifyNewPosts({ store, push, alerts }) : 새 글을 학교별로 묶어 구독 기기에 알림 → 무효 토큰 정리 → notified_at 기록
//
// Expo 응답의 표(ticket)는 보낸 메시지 순서와 같다. status:"error" 이고 details.error 가 "DeviceNotRegistered" 이면
// 앱이 지워졌거나 알림 권한이 꺼진 기기이므로 기기 정보를 지운다.

import { chunk, sleep } from "./util.js";

export const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
export const EXPO_BATCH_SIZE = 100;

/**
 * @param {object} [opts]
 * @param {typeof fetch} [opts.fetch] 테스트에서는 가짜 fetch 를 넣는다
 * @param {string} [opts.accessToken] Expo 계정의 "푸시 보안" 을 켠 경우에만 필요 (EXPO_ACCESS_TOKEN)
 * @param {string} [opts.url]
 * @param {number} [opts.retries] 일시 오류(429 너무 많은 요청, 5xx 서버 오류, 연결 끊김)일 때 다시 시도할 횟수
 * @param {number} [opts.retryDelayMs] 첫 재시도까지 기다리는 시간. 다시 실패하면 두 배씩 늘림
 * @param {(ms:number) => Promise<void>} [opts.sleep] 테스트에서 기다리지 않게 바꿈
 */
export function createExpoPush({
  fetch: fetchImpl = globalThis.fetch,
  accessToken,
  url = EXPO_PUSH_URL,
  retries = 2,
  retryDelayMs = 1000,
  sleep: wait = sleep,
} = {}) {
  const post = async (batch) => {
    for (let attempt = 0; ; attempt++) {
      let retryable = false;
      try {
        const res = await fetchImpl(url, {
          method: "POST",
          headers: {
            accept: "application/json",
            "accept-encoding": "gzip, deflate",
            "content-type": "application/json",
            ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
          },
          body: JSON.stringify(batch),
        });
        const json = await res.json().catch(() => null);
        if (res.ok && Array.isArray(json?.data)) return json.data;
        retryable = res.status === 429 || res.status >= 500;
        const why = json?.errors?.map((e) => e.message).join(", ") || `HTTP ${res.status}`;
        throw new Error(`Expo 발송 실패: ${why}`);
      } catch (err) {
        if (!err.message?.startsWith("Expo 발송 실패")) retryable = true; // 연결 오류
        if (!retryable || attempt >= retries) throw err;
        await wait(retryDelayMs * 2 ** attempt);
      }
    }
  };

  return {
    /**
     * @param {{to:string, title?:string, body?:string, data?:object}[]} messages
     * @returns {Promise<{tickets:object[], invalidTokens:string[], errors:string[]}>}
     *   tickets[i] 는 messages[i] 의 결과. 묶음 하나가 통째로 실패하면 그 묶음의 표는 {status:"error", message} 로 채운다.
     */
    async send(messages) {
      const tickets = [];
      const invalidTokens = [];
      const errors = [];
      for (const batch of chunk(messages, EXPO_BATCH_SIZE)) {
        let batchTickets;
        try {
          batchTickets = await post(batch);
        } catch (err) {
          errors.push(String(err?.message || err));
          batchTickets = batch.map(() => ({ status: "error", message: String(err?.message || err) }));
        }
        batch.forEach((m, i) => {
          const t = batchTickets[i] || { status: "error", message: "응답에 결과가 없음" };
          tickets.push(t);
          if (t.status === "error" && t.details?.error === "DeviceNotRegistered") invalidTokens.push(m.to);
        });
      }
      return { tickets, invalidTokens, errors };
    },
  };
}

/** Expo 푸시 토큰 모양인가 (ExponentPushToken[...] / ExpoPushToken[...]) */
export function isExpoPushToken(token) {
  return /^Expo(nent)?PushToken\[[^\]]+\]$/.test(String(token || ""));
}

/** 알림 본문 최대 글자 수 (잠금 화면에서 두세 줄 정도) */
export const BODY_MAX = 80;

/**
 * 알림에 쓸 제목: 알림 제목에 이미 "가정통신문" 이 있으므로 [가정통신문] 같은 말머리는 떼고,
 * [긴급]·[3학년] 처럼 뜻이 있는 말머리는 남긴다. 너무 길면 … 으로 줄인다.
 */
export function shortTitle(title, max = BODY_MAX) {
  let s = String(title || "").replace(/\s+/g, " ").trim();
  s = s.replace(/^\s*\[\s*가정\s*통신(문)?\s*\]\s*/, "").replace(/^\s*가정통신문\s*[-:·]\s*/, "") || s;
  return [...s].length > max ? [...s].slice(0, max - 1).join("") + "…" : s;
}

/** 운영자 화면에서 직접 쓴 공지의 external_id 앞말 (supabase/migrations/006_school_notices.sql) */
export const MANUAL_PREFIX = "manual:";

/** 직접 쓴 공지인가: kind:"notice" 이거나 external_id 가 manual: 로 시작 */
export function isSchoolNotice(alert) {
  return alert?.kind === "notice" || String(alert?.externalId ?? "").startsWith(MANUAL_PREFIX);
}

/**
 * 학교 하나의 새 글들 → 알림 문구. 한 번에 여러 개면 하나로 묶는다(알림 폭탄 방지).
 * 직접 쓴 공지만 모인 묶음이면 "가정통신문" 대신 "공지" 라고 쓴다.
 * @param {{name?:string}} school
 * @param {{id, title, url, schoolId, kind?, externalId?}[]} posts
 */
export function buildMessage(school, posts) {
  const name = school?.name || "학교";
  const first = posts[0];
  const what = posts.every(isSchoolNotice) ? "공지" : "가정통신문";
  if (posts.length === 1) {
    return {
      title: `${name} ${what}`,
      body: shortTitle(first.title, BODY_MAX),
      data: { type: "post", schoolId: first.schoolId, postId: first.id, url: first.url },
    };
  }
  return {
    title: `${name} ${what} ${posts.length}건`,
    body: `${shortTitle(first.title, BODY_MAX - 8)} 외 ${posts.length - 1}건`,
    data: { type: "posts", schoolId: first.schoolId, postIds: posts.map((p) => p.id) },
  };
}

/**
 * @param {object} args
 * @param {object} args.store
 * @param {{send:Function}} args.push createExpoPush() 결과
 * @param {{id, schoolId, schoolName?, title, url}[]} args.alerts crawlBoard 결과의 alerts 를 모은 것 (schoolName 이 붙어 있으면 문구에 사용)
 * @param {() => Date} [args.now]
 * @returns {Promise<{schools:number, devices:number, sent:number, failed:number, removedTokens:number, notifiedPosts:number, errors:string[]}>}
 */
export async function notifyNewPosts({ store, push, alerts, now = () => new Date() }) {
  const summary = { schools: 0, devices: 0, sent: 0, failed: 0, removedTokens: 0, notifiedPosts: 0, errors: [] };
  // 학교별로 묶되, 직접 쓴 공지와 가정통신문은 알림 제목이 다르므로 따로 묶는다
  const bySchool = new Map();
  for (const a of alerts) {
    const key = `${a.schoolId}\u0000${isSchoolNotice(a) ? "notice" : "post"}`;
    if (!bySchool.has(key)) bySchool.set(key, []);
    bySchool.get(key).push(a);
  }
  for (const posts of bySchool.values()) {
    const schoolId = posts[0].schoolId;
    summary.schools++;
    const devices = (await store.listSubscribedDevices(schoolId)).filter((d) => isExpoPushToken(d.pushToken));
    summary.devices += devices.length;
    const msg = buildMessage({ name: posts[0].schoolName }, posts);
    const messages = devices.map((d) => ({ to: d.pushToken, sound: "default", priority: "high", channelId: "default", ...msg }));
    let ok = true;
    if (messages.length) {
      const { tickets, invalidTokens, errors } = await push.send(messages);
      const sent = tickets.filter((t) => t.status === "ok").length;
      summary.sent += sent;
      summary.failed += tickets.length - sent;
      summary.errors.push(...errors);
      if (invalidTokens.length) {
        await store.deleteDevicesByTokens(invalidTokens);
        summary.removedTokens += invalidTokens.length;
      }
      // 묶음이 전부 통신 오류로 실패했으면 notified_at 을 남기지 않는다(나중에 다시 보낼 수 있게)
      ok = sent > 0 || errors.length === 0;
    }
    if (ok) {
      await store.markNotified(posts.map((p) => p.id), now());
      summary.notifiedPosts += posts.length;
    }
  }
  return summary;
}
