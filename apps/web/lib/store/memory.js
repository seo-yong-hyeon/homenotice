// 개발용 저장소: Supabase 없이 화면을 확인할 때 쓴다.
// 데이터는 JSON 파일 하나(.dev-data/store.json)에 저장해서 개발 서버를 다시 켜도 남는다.
// 표와 칸 이름은 supabase/migrations/001_init.sql 과 똑같이 맞춘다(나중에 Supabase 로 바꿔도 화면 코드는 그대로).
import { readFileSync, writeFileSync, mkdirSync, renameSync } from "node:fs";
import { dirname, join } from "node:path";
import { randomUUID } from "node:crypto";
import { summarizeSchools, byNewest, pickPatch, SCHOOL_PATCH_FIELDS, BOARD_PATCH_FIELDS, applyCrawlResult } from "./shared.js";
import { noticeUrl } from "../notice.js";

const empty = () => ({ schools: [], boards: [], posts: [], crawl_logs: [], school_requests: [], seq: { posts: 0, crawl_logs: 0, school_requests: 0 } });

export function createMemoryStore({ file = join(process.cwd(), ".dev-data", "store.json"), persist = true } = {}) {
  let cache = null;

  function load() {
    if (!persist) return (cache ??= empty());
    try {
      return { ...empty(), ...JSON.parse(readFileSync(/*turbopackIgnore: true*/ file, "utf8")) };
    } catch {
      return empty();
    }
  }
  function save(data) {
    if (!persist) {
      cache = data;
      return;
    }
    mkdirSync(/*turbopackIgnore: true*/ dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    writeFileSync(/*turbopackIgnore: true*/ tmp, JSON.stringify(data, null, 1));
    renameSync(/*turbopackIgnore: true*/ tmp, file);
  }
  const now = () => new Date().toISOString();

  return {
    kind: "memory",

    async listSchools() {
      const d = load();
      return summarizeSchools(d.schools, d.boards, d.posts);
    },

    async getSchool(id) {
      const d = load();
      const school = d.schools.find((s) => s.id === id);
      if (!school) return null;
      return { ...school, boards: d.boards.filter((b) => b.school_id === id) };
    },

    async findDuplicate({ neis_code, homepage }) {
      const d = load();
      const host = hostOf(homepage);
      return (
        d.schools.find((s) => (neis_code && s.neis_code === neis_code) || (host && hostOf(s.homepage) === host)) || null
      );
    },

    async createSchool({ school, board }) {
      const d = load();
      if (school.neis_code && d.schools.some((s) => s.neis_code === school.neis_code)) {
        throw new Error("이미 등록된 학교예요 (나이스 학교 코드가 같음)");
      }
      const s = {
        id: randomUUID(),
        neis_office: school.neis_office ?? null,
        neis_code: school.neis_code ?? null,
        name: school.name,
        region: school.region ?? null,
        level: school.level ?? null,
        homepage: school.homepage,
        status: "draft",
        created_at: now(),
      };
      d.schools.push(s);
      if (board) d.boards.push(newBoard(s.id, board));
      save(d);
      return s;
    },

    async addBoard(schoolId, board) {
      const d = load();
      if (!d.schools.some((s) => s.id === schoolId)) throw new Error("학교를 찾을 수 없어요");
      const b = newBoard(schoolId, board);
      d.boards.push(b);
      save(d);
      return b;
    },

    async updateSchool(id, patch) {
      const d = load();
      const s = d.schools.find((x) => x.id === id);
      if (!s) throw new Error("학교를 찾을 수 없어요");
      Object.assign(s, pickPatch(patch, SCHOOL_PATCH_FIELDS));
      save(d);
      return s;
    },

    async updateBoard(id, patch) {
      const d = load();
      const b = d.boards.find((x) => x.id === id);
      if (!b) throw new Error("게시판을 찾을 수 없어요");
      Object.assign(b, pickPatch(patch, BOARD_PATCH_FIELDS));
      save(d);
      return b;
    },

    async deleteBoard(id) {
      const d = load();
      d.boards = d.boards.filter((b) => b.id !== id);
      d.posts = d.posts.filter((p) => p.board_id !== id);
      d.crawl_logs = d.crawl_logs.filter((l) => l.board_id !== id);
      save(d);
    },

    async deleteSchool(id) {
      const d = load();
      const boardIds = new Set(d.boards.filter((b) => b.school_id === id).map((b) => b.id));
      d.schools = d.schools.filter((s) => s.id !== id);
      d.boards = d.boards.filter((b) => b.school_id !== id);
      d.posts = d.posts.filter((p) => p.school_id !== id);
      d.crawl_logs = d.crawl_logs.filter((l) => !boardIds.has(l.board_id));
      save(d);
    },

    async listPosts({ schoolId, limit = 20 } = {}) {
      const d = load();
      return d.posts
        .filter((p) => !schoolId || p.school_id === schoolId)
        .sort(byNewest)
        .slice(0, limit);
    },

    async listCrawlLogs({ schoolId, boardId, onlyFailed = false, limit = 50 } = {}) {
      const d = load();
      const boards = new Map(d.boards.map((b) => [b.id, b]));
      const schools = new Map(d.schools.map((s) => [s.id, s]));
      return d.crawl_logs
        .filter((l) => (!boardId || l.board_id === boardId) && (!schoolId || boards.get(l.board_id)?.school_id === schoolId))
        .filter((l) => !onlyFailed || !l.ok)
        .sort((a, b) => b.started_at.localeCompare(a.started_at))
        .slice(0, limit)
        .map((l) => {
          const b = boards.get(l.board_id);
          const s = b && schools.get(b.school_id);
          return { ...l, board_label: b?.label ?? null, school_id: s?.id ?? null, school_name: s?.name ?? null };
        });
    },

    /** 대시보드 숫자: since 이후 수집 횟수·실패 횟수·새 글 수 */
    async stats({ since }) {
      const d = load();
      const logs = d.crawl_logs.filter((l) => l.started_at >= since);
      return {
        checks: logs.length,
        failures: logs.filter((l) => !l.ok).length,
        newPosts: d.posts.filter((p) => !p.hidden && p.first_seen_at >= since).length,
      };
    },

    /** 소개 페이지 숫자: 지금까지 알림을 보낸 글 수 */
    async publicStats() {
      const d = load();
      return { notified: d.posts.filter((p) => p.notified_at).length };
    },

    // 학교 추가 신청
    async createSchoolRequest(req) {
      const d = load();
      d.school_requests ??= [];
      d.seq.school_requests = (d.seq.school_requests || 0) + 1;
      const row = { id: d.seq.school_requests, school_name: req.school_name, region: req.region ?? null, note: req.note ?? null, status: "new", created_at: now() };
      d.school_requests.push(row);
      save(d);
      return row;
    },
    async countSchoolRequestsSince(since) {
      return (load().school_requests || []).filter((r) => r.created_at >= since).length;
    },
    async listSchoolRequests({ limit = 200 } = {}) {
      return [...(load().school_requests || [])].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, limit);
    },
    async updateSchoolRequest(id, { status }) {
      const d = load();
      const r = (d.school_requests || []).find((x) => x.id === Number(id));
      if (r) r.status = status;
      save(d);
    },
    async deleteSchoolRequest(id) {
      const d = load();
      d.school_requests = (d.school_requests || []).filter((x) => x.id !== Number(id));
      save(d);
    },

    // 직접 쓰는 학교 공지 (006_school_notices.sql). row 는 lib/notice.js 의 newNoticeRow()
    async createNotice(row, { origin }) {
      const d = load();
      if (!d.schools.some((s) => s.id === row.school_id)) throw new Error("학교를 찾을 수 없어요");
      const id = ++d.seq.posts;
      const p = { ...row, id, url: noticeUrl(origin, id), first_seen_at: now(), notified_at: null };
      d.posts.push(p);
      save(d);
      return p;
    },
    async getNotice(id) {
      const d = load();
      const p = d.posts.find((x) => x.id === Number(id) && x.source === "manual");
      if (!p) return null;
      const s = d.schools.find((x) => x.id === p.school_id);
      return { ...p, school: s ? { id: s.id, name: s.name, region: s.region, homepage: s.homepage, status: s.status } : null };
    },
    async listNotices({ schoolId, limit = 20 } = {}) {
      return load()
        .posts.filter((p) => p.school_id === schoolId && p.source === "manual")
        .sort((a, b) => b.id - a.id)
        .slice(0, limit);
    },
    async setPostHidden(id, hidden) {
      const d = load();
      const p = d.posts.find((x) => x.id === Number(id));
      if (p) p.hidden = !!hidden;
      save(d);
    },
    async setPushPending(id, on) {
      const d = load();
      const p = d.posts.find((x) => x.id === Number(id));
      if (p) p.push_pending = !!on;
      save(d);
    },

    /** 수집 결과 저장(개발용 "수집 시험"에서 사용). 이미 있는 글은 건너뛴다. @returns 새 글 수 */
    async recordCrawl(boardId, result) {
      const d = load();
      const board = d.boards.find((b) => b.id === boardId);
      if (!board) throw new Error("게시판을 찾을 수 없어요");
      let added = 0;
      if (result.ok) {
        const have = new Set(d.posts.filter((p) => p.board_id === boardId).map((p) => p.external_id));
        for (const p of result.posts || []) {
          if (have.has(String(p.externalId))) continue;
          d.posts.push({
            id: ++d.seq.posts,
            board_id: boardId,
            school_id: board.school_id,
            external_id: String(p.externalId),
            title: p.title,
            category: p.category ?? null,
            url: p.url,
            posted_at: p.postedAt ?? null,
            attachments: p.attachments ?? [],
            first_seen_at: now(),
            notify: p.notify !== false,
            notified_at: null,
            hidden: false,
          });
          added++;
        }
      }
      d.crawl_logs.push({
        id: ++d.seq.crawl_logs,
        board_id: boardId,
        started_at: result.startedAt || now(),
        ok: !!result.ok,
        method: result.method ?? null,
        found: result.posts?.length ?? null,
        new_posts: result.ok ? added : null,
        error: result.error ?? null,
      });
      applyCrawlResult(board, result, now());
      save(d);
      return added;
    },
  };
}

function newBoard(schoolId, board) {
  return {
    id: randomUUID(),
    school_id: schoolId,
    platform: board.platform,
    label: board.label || "가정통신문",
    config: board.config,
    exclude_keywords: board.exclude_keywords ?? [],
    interval_minutes: board.interval_minutes ?? 10,
    enabled: true,
    baseline_done: false,
    last_checked_at: null,
    last_success_at: null,
    last_method: null,
    last_error: null,
    fail_count: 0,
    created_at: new Date().toISOString(),
  };
}


export function hostOf(url) {
  try {
    return new URL(/^https?:\/\//i.test(url) ? url : `http://${url}`).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return null;
  }
}
