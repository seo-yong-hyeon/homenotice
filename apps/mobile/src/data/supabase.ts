import type { NoticeRepository } from './repository';
import type { PostWithSchool, School } from './types';

/**
 * Supabase 에서 읽는 실제 데이터 출처.
 * - anon key(공개 키)만 쓴다. 보안 규칙(001_init.sql 의 RLS) 때문에
 *   "운영 중인 학교"와 "그 학교의 숨기지 않은 글"만 읽힌다.
 * - 새 패키지를 넣지 않으려고 Supabase 의 REST 주소(/rest/v1)를 fetch 로 직접 부른다.
 */

const SCHOOL_COLS = 'id,name,region,level,homepage';
const POST_COLS =
  'id,school_id,title,category,url,posted_at,attachments,first_seen_at,school:schools(id,name)';
const TIMEOUT_MS = 15000;

/** PostgREST 필터에서 특별한 뜻이 있는 글자를 뺀다 (쉼표·괄호·별표·따옴표·백슬래시·퍼센트) */
export function cleanQuery(q: string): string {
  return q.replace(/[,()*"'\\%:.]/g, ' ').replace(/\s+/g, '').slice(0, 30);
}

/** 제목 앞의 말머리가 꼬리표와 겹치면 뗀다: "[가정통신문] 소풍 안내" + 꼬리표 "가정통신문" → "소풍 안내" */
export function tidyTitle(title: string, category: string | null): string {
  if (!category) return title;
  const prefix = `[${category}]`;
  const rest = title.startsWith(prefix) ? title.slice(prefix.length).trim() : title;
  return rest || title;
}

const tidy = (p: PostWithSchool): PostWithSchool => ({ ...p, title: tidyTitle(p.title, p.category) });

const inList = (ids: (string | number)[]) => `in.(${ids.map((x) => `"${x}"`).join(',')})`;

export function createSupabaseRepository(url: string, anonKey: string): NoticeRepository {
  const base = `${url.replace(/\/+$/, '')}/rest/v1`;

  async function get<T>(table: string, params: Record<string, string>): Promise<T> {
    const qs = new URLSearchParams(params).toString();
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(`${base}/${table}?${qs}`, {
        headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}`, Accept: 'application/json' },
        signal: ctrl.signal,
      });
      if (!res.ok) throw new Error(`서버 응답 ${res.status}`);
      return (await res.json()) as T;
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    async searchSchools(query) {
      const q = cleanQuery(query);
      const params: Record<string, string> = { select: SCHOOL_COLS, order: 'name.asc', limit: '100' };
      if (q) params.or = `(name.ilike.*${q}*,region.ilike.*${q}*)`;
      return get<School[]>('schools', params);
    },

    async getSchools(ids) {
      if (!ids.length) return [];
      return get<School[]>('schools', { select: SCHOOL_COLS, id: inList(ids) });
    },

    async listPosts(schoolIds, options) {
      if (!schoolIds.length) return [];
      const rows = await get<PostWithSchool[]>('posts', {
        select: POST_COLS,
        school_id: inList(schoolIds),
        // 작성일 순(같은 날이면 늦게 발견한 글 먼저). 오래된 글이 늦게 발견돼도 새 글 위로 올라오지 않게.
        order: 'posted_at.desc.nullslast,first_seen_at.desc,id.desc',
        limit: String(options?.limit ?? 50),
      });
      return rows.map(tidy);
    },

    async getPost(id) {
      const rows = await get<PostWithSchool[]>('posts', { select: POST_COLS, id: `eq.${id}`, limit: '1' });
      return rows[0] ? tidy(rows[0]) : null;
    },
  };
}
