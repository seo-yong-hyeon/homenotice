import type { PostWithSchool, School } from './types';

/**
 * 화면이 데이터를 가져오는 유일한 통로.
 * 지금은 mock.ts(가짜 데이터)가 이 약속을 지키고, 나중에 supabase.ts 를 만들어 바꿔 끼운다.
 * 화면 코드는 이 인터페이스만 알기 때문에 데이터 출처가 바뀌어도 고칠 필요가 없다.
 */
export interface NoticeRepository {
  /** 학교 이름으로 찾기. 빈 문자열이면 전체(앱에 보이는 = 운영 중인 학교). */
  searchSchools(query: string): Promise<School[]>;

  /** 고른 학교들의 정보 */
  getSchools(ids: string[]): Promise<School[]>;

  /**
   * 고른 학교들의 가정통신문, 최신순(작성일 posted_at 내림차순, 같은 날이면 first_seen_at 내림차순).
   * Supabase 로 바꿀 때:
   *   from('posts').select('*, school:schools(id,name)').in('school_id', ids)
   *     .order('posted_at', { ascending: false, nullsFirst: false }).order('first_seen_at', { ascending: false }).limit(limit)
   */
  listPosts(schoolIds: string[], options?: { limit?: number }): Promise<PostWithSchool[]>;

  /** 글 하나. 없거나 숨겨졌으면 null */
  getPost(id: number): Promise<PostWithSchool | null>;
}
