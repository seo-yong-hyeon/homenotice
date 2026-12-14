// Supabase 저장소 (서버 전용: service role key 를 쓰므로 RLS 를 무시하고 모든 표를 읽고 쓴다)
// 표 구조는 supabase/migrations/001_init.sql. 인터페이스 설명은 store/memory.js 맨 위 참고.
//
// 앱(apps/mobile)에서는 절대 쓰지 않는다. 앱은 anon key 만 쓴다.

import { createClient } from "@supabase/supabase-js";
import { boardFromRow, boardPatchToRow, postToRow } from "./mapping.js";
import { chunk } from "../util.js";

const PAGE = 1000; // Supabase 는 한 번에 최대 1000행까지 돌려준다
const IN_CHUNK = 100; // in(...) 목록이 너무 길면 주소가 길어지므로 나눠서

/**
 * @param {object} opts
 * @param {string} [opts.url] SUPABASE_URL
 * @param {string} [opts.serviceRoleKey] SUPABASE_SERVICE_ROLE_KEY
 * @param {object} [opts.client] 이미 만든 supabase 클라이언트 (테스트에서 가짜를 넣을 때)
 */
export function createSupabaseStore({ url, serviceRoleKey, client } = {}) {
  if (!client) {
    if (!url || !serviceRoleKey) throw new Error("Supabase 주소(SUPABASE_URL)와 service role key(SUPABASE_SERVICE_ROLE_KEY)가 필요해요");
    client = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  }
  const db = client;

  const check = ({ data, error }, what) => {
    if (error) throw new Error(`DB 오류(${what}): ${error.message || error}`);
    return data;
  };

  const toPostRef = (r) => ({ id: r.id, externalId: r.external_id, hidden: r.hidden });

  return {
    client: db,

    async listCandidateBoards({ statuses = ["active"] } = {}) {
      const rows = [];
      for (let from = 0; ; from += PAGE) {
        const data = check(
          await db
            .from("boards")
            .select("*, schools!inner(id, name, status)")
            .eq("enabled", true)
            .in("schools.status", statuses)
            .order("id")
            .range(from, from + PAGE - 1),
          "게시판 목록",
        );
        rows.push(...data);
        if (data.length < PAGE) break;
      }
      return rows.map(boardFromRow);
    },

    async claimBoard(board, at) {
      let q = db.from("boards").update({ last_checked_at: at.toISOString() }).eq("id", board.id);
      q = board.lastCheckedAt ? q.eq("last_checked_at", board.lastCheckedAt) : q.is("last_checked_at", null);
      const data = check(await q.select("id"), "게시판 잡기");
      return data.length > 0;
    },

    async findPosts(boardId, externalIds) {
      const out = [];
      for (const ids of chunk(externalIds.map(String), IN_CHUNK)) {
        const data = check(
          await db.from("posts").select("id, external_id, hidden").eq("board_id", boardId).in("external_id", ids),
          "글 찾기",
        );
        out.push(...data.map(toPostRef));
      }
      return out;
    },

    async listRecentPosts(boardId, limit) {
      const data = check(
        await db
          .from("posts")
          .select("id, external_id, hidden")
          .eq("board_id", boardId)
          .eq("hidden", false)
          .order("first_seen_at", { ascending: false })
          .order("id", { ascending: false })
          .limit(limit),
        "최근 글",
      );
      return data.map(toPostRef);
    },

    async insertPosts(posts) {
      if (!posts.length) return [];
      const data = check(
        await db
          .from("posts")
          .upsert(posts.map(postToRow), { onConflict: "board_id,external_id", ignoreDuplicates: true })
          .select("id, external_id"),
        "글 저장",
      );
      return data.map((r) => ({ id: r.id, externalId: r.external_id }));
    },

    async setPostsHidden(ids, hidden) {
      for (const part of chunk(ids, IN_CHUNK)) check(await db.from("posts").update({ hidden }).in("id", part), "글 숨기기");
    },

    async updateBoard(boardId, patch) {
      check(await db.from("boards").update(boardPatchToRow(patch)).eq("id", boardId), "게시판 상태");
    },

    async addCrawlLog(log) {
      check(
        await db.from("crawl_logs").insert({
          board_id: log.boardId,
          started_at: log.startedAt instanceof Date ? log.startedAt.toISOString() : log.startedAt,
          ok: log.ok,
          method: log.method ?? null,
          found: log.found ?? null,
          new_posts: log.newPosts ?? null,
          error: log.error ?? null,
        }),
        "수집 기록",
      );
    },

    async listSubscribedDevices(schoolId) {
      const out = [];
      for (let from = 0; ; from += PAGE) {
        const data = check(
          await db
            .from("subscriptions")
            .select("device_id, devices!inner(push_token)")
            .eq("school_id", schoolId)
            .order("device_id")
            .range(from, from + PAGE - 1),
          "구독 기기",
        );
        out.push(...data.map((r) => ({ deviceId: r.device_id, pushToken: r.devices?.push_token })));
        if (data.length < PAGE) break;
      }
      return out;
    },

    async deleteDevicesByTokens(tokens) {
      for (const part of chunk(tokens, IN_CHUNK)) check(await db.from("devices").delete().in("push_token", part), "기기 정리");
    },

    async countSubscribers(schoolId) {
      const count = async (role) => {
        let q = db
          .from("subscriptions")
          .select(role ? "device_id, devices!inner(role)" : "device_id", { count: "exact", head: true })
          .eq("school_id", schoolId);
        if (role) q = q.eq("devices.role", role);
        const res = await q;
        check(res, "구독 기기 수");
        return res.count ?? 0;
      };
      const [total, parent, student] = await Promise.all([count(null), count("parent"), count("student")]);
      return { total, parent, student };
    },

    async deleteCrawlLogsBefore(at) {
      const iso = at instanceof Date ? at.toISOString() : at;
      const res = await db.from("crawl_logs").delete({ count: "exact" }).lt("started_at", iso);
      check(res, "수집 기록 정리");
      return res.count ?? 0;
    },

    async deleteDevicesSeenBefore(at) {
      const iso = at instanceof Date ? at.toISOString() : at;
      // 구독(subscriptions)은 on delete cascade 로 함께 지워진다
      const res = await db.from("devices").delete({ count: "exact" }).lt("last_seen_at", iso);
      check(res, "오래된 기기 정리");
      return res.count ?? 0;
    },

    async markNotified(postIds, at) {
      const iso = at instanceof Date ? at.toISOString() : at;
      for (const part of chunk(postIds, IN_CHUNK)) check(await db.from("posts").update({ notified_at: iso, push_pending: false }).in("id", part), "알림 기록");
    },

    async listPendingAlerts(since) {
      const data = check(
        await db
          .from("posts")
          .select("id, school_id, external_id, title, url, schools!inner(name, status)")
          .eq("push_pending", true)
          .gte("first_seen_at", since instanceof Date ? since.toISOString() : since)
          .eq("schools.status", "active")
          .order("id")
          .limit(500),
        "못 보낸 알림",
      );
      return data.map((r) => ({ id: r.id, schoolId: r.school_id, schoolName: r.schools?.name ?? null, externalId: r.external_id, title: r.title, url: r.url }));
    },
  };
}

/** 환경 변수(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)로 만들기 */
export function createSupabaseStoreFromEnv(env = process.env) {
  return createSupabaseStore({ url: env.SUPABASE_URL, serviceRoleKey: env.SUPABASE_SERVICE_ROLE_KEY });
}
