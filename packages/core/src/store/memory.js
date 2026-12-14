// 테스트용 메모리 저장소. 실제 DB(001_init.sql)와 같은 표·열 이름(snake_case)으로 데이터를 들고 있어서
// 테스트에서 store.data.posts 처럼 들여다보고 확인할 수 있다.
//
// 저장소 인터페이스 (Supabase 저장소도 똑같이 구현한다. 모든 함수는 Promise 를 돌려준다)
//   listCandidateBoards({ statuses })     켜져 있는(enabled) 게시판 + 학교 정보. 학교 status 가 statuses 중 하나인 것만
//   claimBoard(board, at)                 다른 수집 작업이 먼저 가져가지 않았으면 last_checked_at 을 at 으로 바꾸고 true
//   findPosts(boardId, externalIds)       이미 저장된 글 [{ id, externalId, hidden }]
//   listRecentPosts(boardId, limit)       숨기지 않은 최근 글 [{ id, externalId, hidden }] (사라진 글 찾기용)
//   insertPosts(posts)                    새 글 저장. 이미 있는 (boardId, externalId) 는 건너뜀. 저장된 글 [{ id, externalId }]
//   setPostsHidden(ids, hidden)
//   updateBoard(boardId, patch)           patch 는 camelCase (lastCheckedAt, failCount ...)
//   addCrawlLog(log)
//   listSubscribedDevices(schoolId)       [{ deviceId, pushToken }]
//   deleteDevicesByTokens(tokens)         알림 토큰이 더 이상 쓸 수 없을 때 기기와 구독을 지움
//   markNotified(postIds, at)             notified_at 기록 + push_pending 해제
//   listPendingAlerts(since)              since 이후 처음 본 글 중 아직 못 보낸 알림(push_pending) [{ id, schoolId, schoolName, externalId, title, url }]. 운영 중 학교만
//   countSubscribers(schoolId)           { total, parent, student } 구독 기기 수 (역할을 안 고른 기기는 total 에만)
//   deleteCrawlLogsBefore(at)             at 보다 오래된 수집 기록 삭제, 지운 개수
//   deleteDevicesSeenBefore(at)           at 이후 앱을 열지 않은 기기 삭제(구독도), 지운 개수

import { boardFromRow, boardPatchToRow, postToRow } from "./mapping.js";

let seq = 0;
const uuid = () => `mem-${++seq}`;
const iso = (d) => (d instanceof Date ? d.toISOString() : d ?? null);

/**
 * @param {{schools?:object[], boards?:object[], posts?:object[], devices?:object[], subscriptions?:object[], crawl_logs?:object[]}} seed
 *   DB 행 모양(snake_case). 빠진 열은 001_init.sql 의 기본값으로 채운다.
 */
export function createMemoryStore(seed = {}) {
  const data = {
    schools: (seed.schools || []).map((s) => ({ id: uuid(), status: "active", ...s })),
    boards: (seed.boards || []).map((b) => ({
      id: uuid(),
      label: "가정통신문",
      exclude_keywords: [],
      interval_minutes: 10,
      enabled: true,
      baseline_done: false,
      last_checked_at: null,
      last_success_at: null,
      last_method: null,
      last_error: null,
      fail_count: 0,
      created_at: new Date(0).toISOString(),
      ...b,
    })),
    posts: [],
    devices: (seed.devices || []).map((d) => ({ id: uuid(), ...d })),
    subscriptions: [...(seed.subscriptions || [])],
    crawl_logs: [...(seed.crawl_logs || [])],
  };
  let postSeq = 0;
  const insertPostRow = (p) => {
    const row = {
      id: ++postSeq,
      attachments: [],
      notify: true,
      push_pending: false,
      notified_at: null,
      hidden: false,
      category: null,
      posted_at: null,
      first_seen_at: new Date().toISOString(),
      ...p,
    };
    data.posts.push(row);
    return row;
  };
  for (const p of seed.posts || []) insertPostRow(p);

  const school = (id) => data.schools.find((s) => s.id === id);
  const toPostRef = (r) => ({ id: r.id, externalId: r.external_id, hidden: r.hidden });

  return {
    data,

    async listCandidateBoards({ statuses = ["active"] } = {}) {
      return data.boards
        .filter((b) => b.enabled && statuses.includes(school(b.school_id)?.status))
        .map((b) => boardFromRow({ ...b, schools: school(b.school_id) }));
    },

    async claimBoard(board, at) {
      const row = data.boards.find((b) => b.id === board.id);
      if (!row || (row.last_checked_at ?? null) !== (iso(board.lastCheckedAt) ?? null)) return false;
      row.last_checked_at = iso(at);
      return true;
    },

    async findPosts(boardId, externalIds) {
      const want = new Set(externalIds.map(String));
      return data.posts.filter((p) => p.board_id === boardId && want.has(p.external_id)).map(toPostRef);
    },

    async listRecentPosts(boardId, limit) {
      return data.posts
        .filter((p) => p.board_id === boardId && !p.hidden)
        .sort((a, b) => (a.first_seen_at < b.first_seen_at ? 1 : a.first_seen_at > b.first_seen_at ? -1 : b.id - a.id))
        .slice(0, limit)
        .map(toPostRef);
    },

    async insertPosts(posts) {
      const saved = [];
      for (const p of posts) {
        if (data.posts.some((r) => r.board_id === p.boardId && r.external_id === String(p.externalId))) continue;
        const row = insertPostRow(postToRow({ firstSeenAt: new Date(), ...p }));
        saved.push({ id: row.id, externalId: row.external_id });
      }
      return saved;
    },

    async setPostsHidden(ids, hidden) {
      const set = new Set(ids);
      for (const p of data.posts) if (set.has(p.id)) p.hidden = hidden;
    },

    async updateBoard(boardId, patch) {
      const row = data.boards.find((b) => b.id === boardId);
      if (!row) return;
      Object.assign(row, boardPatchToRow(patch));
    },

    async addCrawlLog(log) {
      data.crawl_logs.push({
        id: data.crawl_logs.length + 1,
        board_id: log.boardId,
        started_at: iso(log.startedAt),
        ok: log.ok,
        method: log.method ?? null,
        found: log.found ?? null,
        new_posts: log.newPosts ?? null,
        error: log.error ?? null,
      });
    },

    async listSubscribedDevices(schoolId) {
      return data.subscriptions
        .filter((s) => s.school_id === schoolId)
        .map((s) => data.devices.find((d) => d.id === s.device_id))
        .filter(Boolean)
        .map((d) => ({ deviceId: d.id, pushToken: d.push_token }));
    },

    async deleteDevicesByTokens(tokens) {
      const set = new Set(tokens);
      const gone = new Set(data.devices.filter((d) => set.has(d.push_token)).map((d) => d.id));
      data.devices = data.devices.filter((d) => !gone.has(d.id));
      data.subscriptions = data.subscriptions.filter((s) => !gone.has(s.device_id)); // on delete cascade
    },

    async countSubscribers(schoolId) {
      const devices = data.subscriptions
        .filter((s) => s.school_id === schoolId)
        .map((s) => data.devices.find((d) => d.id === s.device_id))
        .filter(Boolean);
      return {
        total: devices.length,
        parent: devices.filter((d) => d.role === "parent").length,
        student: devices.filter((d) => d.role === "student").length,
      };
    },

    async deleteCrawlLogsBefore(at) {
      const cutoff = iso(at);
      const before = data.crawl_logs.length;
      data.crawl_logs = data.crawl_logs.filter((l) => l.started_at >= cutoff);
      return before - data.crawl_logs.length;
    },

    async deleteDevicesSeenBefore(at) {
      const cutoff = iso(at);
      const gone = new Set(data.devices.filter((d) => (iso(d.last_seen_at) ?? "") < cutoff).map((d) => d.id));
      data.devices = data.devices.filter((d) => !gone.has(d.id));
      data.subscriptions = data.subscriptions.filter((s) => !gone.has(s.device_id));
      return gone.size;
    },

    async markNotified(postIds, at) {
      const set = new Set(postIds);
      for (const p of data.posts) {
        if (!set.has(p.id)) continue;
        p.notified_at = iso(at);
        p.push_pending = false;
      }
    },

    async listPendingAlerts(since) {
      const cutoff = iso(since);
      return data.posts
        .filter((p) => p.push_pending && p.first_seen_at >= cutoff && school(p.school_id)?.status === "active")
        .map((p) => ({ id: p.id, schoolId: p.school_id, schoolName: school(p.school_id)?.name ?? null, externalId: p.external_id, title: p.title, url: p.url }));
    },
  };
}
