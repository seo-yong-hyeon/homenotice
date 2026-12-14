// Supabase 저장소 (운영 환경). 서버 코드에서만 쓴다: service role key 는 보안 규칙(RLS)을 무시하므로
// 절대 브라우저로 보내면 안 된다. 이 파일은 서버 액션·서버 컴포넌트에서만 불러온다.
import { createClient } from "@supabase/supabase-js";
import { summarizeSchools, byNewest, pickPatch, SCHOOL_PATCH_FIELDS, BOARD_PATCH_FIELDS } from "./shared.js";
import { hostOf } from "./memory.js";
import { noticeUrl } from "../notice.js";

export function createSupabaseStore({ url, serviceKey }) {
  const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  const check = ({ data, error }, what) => {
    if (error) throw new Error(`${what}: ${error.message}`);
    return data;
  };

  return {
    kind: "supabase",

    async listSchools() {
      const schools = check(await db.from("schools").select("*"), "학교 목록");
      const boards = check(await db.from("boards").select("*"), "게시판 목록");
      // 학교마다 최근 글 하나만 필요하지만, 운영 규모(학교 수십 곳)에서는 최근 글을 넉넉히 받아 나눠도 충분하다.
      const posts = check(
        await db.from("posts").select("id,school_id,board_id,external_id,title,category,url,posted_at,first_seen_at,hidden")
          .eq("hidden", false).order("first_seen_at", { ascending: false }).limit(2000),
        "최근 글",
      );
      const counts = await countPostsBySchool(db, schools.map((s) => s.id));
      return summarizeSchools(schools, boards, posts).map((s) => ({ ...s, post_count: counts.get(s.id) ?? s.post_count }));
    },

    async getSchool(id) {
      const school = check(await db.from("schools").select("*, boards(*)").eq("id", id).maybeSingle(), "학교");
      return school;
    },

    async findDuplicate({ neis_code, homepage }) {
      if (neis_code) {
        const hit = check(await db.from("schools").select("*").eq("neis_code", neis_code).maybeSingle(), "중복 확인");
        if (hit) return hit;
      }
      const host = hostOf(homepage);
      if (!host) return null;
      const all = check(await db.from("schools").select("id,name,homepage"), "중복 확인");
      return all.find((s) => hostOf(s.homepage) === host) || null;
    },

    async createSchool({ school, board }) {
      const s = check(
        await db.from("schools").insert({
          neis_office: school.neis_office ?? null,
          neis_code: school.neis_code ?? null,
          name: school.name,
          region: school.region ?? null,
          level: school.level ?? null,
          homepage: school.homepage,
          status: "draft",
        }).select().single(),
        "학교 저장",
      );
      if (board) {
        const { error } = await db.from("boards").insert(boardRow(s.id, board));
        if (error) {
          await db.from("schools").delete().eq("id", s.id); // 반쯤 저장된 학교를 남기지 않는다
          throw new Error(`게시판 저장: ${error.message}`);
        }
      }
      return s;
    },

    async addBoard(schoolId, board) {
      return check(await db.from("boards").insert(boardRow(schoolId, board)).select().single(), "게시판 추가");
    },

    async updateSchool(id, patch) {
      return check(await db.from("schools").update(pickPatch(patch, SCHOOL_PATCH_FIELDS)).eq("id", id).select().single(), "학교 수정");
    },

    async updateBoard(id, patch) {
      return check(await db.from("boards").update(pickPatch(patch, BOARD_PATCH_FIELDS)).eq("id", id).select().single(), "게시판 수정");
    },

    async deleteBoard(id) {
      check(await db.from("boards").delete().eq("id", id), "게시판 삭제");
    },

    async deleteSchool(id) {
      check(await db.from("schools").delete().eq("id", id), "학교 삭제"); // 게시판·글·기록은 on delete cascade
    },

    async listPosts({ schoolId, limit = 20 } = {}) {
      let q = db.from("posts").select("*").order("first_seen_at", { ascending: false }).limit(limit);
      if (schoolId) q = q.eq("school_id", schoolId);
      return check(await q, "글 목록").sort(byNewest);
    },

    async listCrawlLogs({ schoolId, boardId, onlyFailed = false, limit = 50 } = {}) {
      let q = db.from("crawl_logs").select("*, boards!inner(label, school_id, schools(name))")
        .order("started_at", { ascending: false }).limit(limit);
      if (boardId) q = q.eq("board_id", boardId);
      if (schoolId) q = q.eq("boards.school_id", schoolId);
      if (onlyFailed) q = q.eq("ok", false);
      return check(await q, "수집 기록").map(({ boards, ...l }) => ({
        ...l,
        board_label: boards?.label ?? null,
        school_id: boards?.school_id ?? null,
        school_name: boards?.schools?.name ?? null,
      }));
    },

    async stats({ since }) {
      const count = async (q, what) => {
        const { count: n, error } = await q;
        if (error) throw new Error(`${what}: ${error.message}`);
        return n ?? 0;
      };
      const [checks, failures, newPosts] = await Promise.all([
        count(db.from("crawl_logs").select("id", { count: "exact", head: true }).gte("started_at", since), "수집 횟수"),
        count(db.from("crawl_logs").select("id", { count: "exact", head: true }).gte("started_at", since).eq("ok", false), "실패 횟수"),
        count(db.from("posts").select("id", { count: "exact", head: true }).gte("first_seen_at", since).eq("hidden", false), "새 글"),
      ]);
      return { checks, failures, newPosts };
    },

    /** 소개 페이지 숫자: 지금까지 알림을 보낸 글 수 */
    async publicStats() {
      const { count, error } = await db.from("posts").select("id", { count: "exact", head: true }).not("notified_at", "is", null);
      if (error) throw new Error(`알림 보낸 수: ${error.message}`);
      return { notified: count ?? 0 };
    },

    // 학교 추가 신청 (005_school_requests.sql)
    async createSchoolRequest(req) {
      return check(await db.from("school_requests").insert(req).select().single(), "학교 추가 신청");
    },
    async countSchoolRequestsSince(since) {
      const { count, error } = await db.from("school_requests").select("id", { count: "exact", head: true }).gte("created_at", since);
      if (error) throw new Error(`신청 수: ${error.message}`);
      return count ?? 0;
    },
    async listSchoolRequests({ limit = 200 } = {}) {
      return check(await db.from("school_requests").select("*").order("created_at", { ascending: false }).limit(limit), "신청 목록");
    },
    async updateSchoolRequest(id, { status }) {
      check(await db.from("school_requests").update({ status }).eq("id", id), "신청 상태 바꾸기");
    },
    async deleteSchoolRequest(id) {
      check(await db.from("school_requests").delete().eq("id", id), "신청 지우기");
    },

    // 직접 쓰는 학교 공지 (006_school_notices.sql). row 는 lib/notice.js 의 newNoticeRow()
    async createNotice(row, { origin }) {
      const p = check(await db.from("posts").insert({ ...row, url: "about:blank" }).select().single(), "공지 저장");
      const { data, error } = await db.from("posts").update({ url: noticeUrl(origin, p.id) }).eq("id", p.id).select().single();
      if (error) {
        await db.from("posts").delete().eq("id", p.id); // 주소 없는 공지를 남기지 않는다
        throw new Error(`공지 저장: ${error.message}`);
      }
      return data;
    },
    /** 공지 하나 + 학교 (없거나 공지가 아니면 null) */
    async getNotice(id) {
      const p = check(
        await db.from("posts").select("*, school:schools(id, name, region, homepage, status)").eq("id", id).eq("source", "manual").maybeSingle(),
        "공지",
      );
      return p;
    },
    async listNotices({ schoolId, limit = 20 } = {}) {
      return check(
        await db.from("posts").select("*").eq("school_id", schoolId).eq("source", "manual").order("id", { ascending: false }).limit(limit),
        "공지 목록",
      );
    },
    async setPostHidden(id, hidden) {
      check(await db.from("posts").update({ hidden: !!hidden }).eq("id", id), "공지 숨기기");
    },
    async setPushPending(id, on) {
      check(await db.from("posts").update({ push_pending: !!on }).eq("id", id), "알림 다시 보내기 표시");
    },

    // 실제 수집·저장은 트랙 B(packages/core)가 맡는다. 운영 환경에서 화면이 직접 글을 저장하지 않는다.
    async recordCrawl() {
      throw new Error("운영 환경의 수집은 /api/cron/crawl 이 맡아요 (Supabase Cron 이 부름)");
    },
  };
}

function boardRow(schoolId, board) {
  return {
    school_id: schoolId,
    platform: board.platform,
    label: board.label || "가정통신문",
    config: board.config,
    exclude_keywords: board.exclude_keywords ?? [],
    interval_minutes: board.interval_minutes ?? 10,
  };
}

async function countPostsBySchool(db, ids) {
  const out = new Map();
  await Promise.all(
    ids.map(async (id) => {
      const { count } = await db.from("posts").select("id", { count: "exact", head: true }).eq("school_id", id).eq("hidden", false);
      out.set(id, count ?? 0);
    }),
  );
  return out;
}
