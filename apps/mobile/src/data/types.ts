/**
 * 앱이 다루는 데이터 모양.
 * supabase/migrations/001_init.sql 의 schools, posts 표와 같은 이름(snake_case)을 그대로 쓴다.
 * 그래서 나중에 Supabase 에서 읽은 행을 거의 그대로 넘길 수 있다.
 * (앱은 anon key 로 "운영 중인 학교"와 "그 학교의 보이는 글"만 읽는다.)
 */

/** schools 표 중 앱에 필요한 열 */
export type School = {
  id: string;
  name: string; // 세연중학교
  region: string | null; // 강원특별자치도
  level: string | null; // 초등학교/중학교/고등학교
  homepage: string; // https://seyeon.gwe.ms.kr
};

/** posts.attachments 의 한 칸. 파일은 복사하지 않고 홈페이지 링크만 저장한다. */
export type Attachment = {
  name: string;
  url: string;
};

/** posts 표 중 앱에 필요한 열 */
export type Post = {
  id: number;
  school_id: string;
  title: string;
  category: string | null; // 말머리
  url: string; // 홈페이지 원문 주소
  posted_at: string | null; // 홈페이지 작성일 'YYYY-MM-DD'
  attachments: Attachment[];
  first_seen_at: string; // 서버가 처음 발견한 시각 (ISO)
};

/** 목록 화면에서 학교 이름을 함께 보여 주기 위한 모양 */
export type PostWithSchool = Post & { school: Pick<School, 'id' | 'name'> };

/** 앱 사용자가 고르는 역할. 고르지 않아도 된다(null). */
export type Role = 'parent' | 'student';
