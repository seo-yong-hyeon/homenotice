import type { NoticeRepository } from './repository';
import type { Post, PostWithSchool, School } from './types';

/**
 * 가짜 데이터. Supabase 가 준비되기 전까지 화면을 만들고 확인하는 용도.
 * 학교 이름은 실제 학교 이름을 빌렸지만 글 제목·첨부파일은 예시다.
 * 세연중학교 홈페이지 주소만 실제 주소이고, 나머지 학교와 첨부파일 주소는 예시(example.com)다.
 */

const SCHOOLS: School[] = [
  {
    id: 'sch-seyeon-m',
    name: '세연중학교',
    region: '강원특별자치도',
    level: '중학교',
    homepage: 'https://seyeon.gwe.ms.kr',
  },
  {
    id: 'sch-chuncheon-e',
    name: '춘천초등학교',
    region: '강원특별자치도',
    level: '초등학교',
    homepage: 'https://example.com/chuncheon-e',
  },
  {
    id: 'sch-wonju-h',
    name: '원주고등학교',
    region: '강원특별자치도',
    level: '고등학교',
    homepage: 'https://example.com/wonju-h',
  },
  {
    id: 'sch-gangneung-m',
    name: '강릉중학교',
    region: '강원특별자치도',
    level: '중학교',
    homepage: 'https://example.com/gangneung-m',
  },
  {
    id: 'sch-sokcho-e',
    name: '속초초등학교',
    region: '강원특별자치도',
    level: '초등학교',
    homepage: 'https://example.com/sokcho-e',
  },
  {
    id: 'sch-dunsan-m',
    name: '둔산중학교',
    region: '대전광역시',
    level: '중학교',
    homepage: 'https://example.com/dunsan-m',
  },
  {
    id: 'sch-daejeon-e',
    name: '대전초등학교',
    region: '대전광역시',
    level: '초등학교',
    homepage: 'https://example.com/daejeon-e',
  },
  {
    id: 'sch-cheonan-h',
    name: '천안고등학교',
    region: '충청남도',
    level: '고등학교',
    homepage: 'https://example.com/cheonan-h',
  },
  {
    id: 'sch-gongju-e',
    name: '공주초등학교',
    region: '충청남도',
    level: '초등학교',
    homepage: 'https://example.com/gongju-e',
  },
  {
    id: 'sch-asan-m',
    name: '아산중학교',
    region: '충청남도',
    level: '중학교',
    homepage: 'https://example.com/asan-m',
  },
];

/** [학교, 며칠 전, 말머리, 제목, 첨부파일 이름들] */
const RAW_POSTS: [string, number, string | null, string, string[]][] = [
  [
    'sch-seyeon-m',
    0,
    '가정통신문',
    '2026학년도 겨울방학 방과후학교 참가 신청 안내',
    ['겨울방학 방과후학교 안내문.hwp', '참가 신청서.hwp'],
  ],
  ['sch-seyeon-m', 1, '안내', '학교폭력 예방 교육 실시 안내', ['학교폭력 예방 안내.pdf']],
  ['sch-seyeon-m', 3, '가정통신문', '2학기 기말고사 이후 학사 운영 안내', []],
  ['sch-seyeon-m', 6, '급식', '12월 학교 급식 식단표 및 알레르기 정보', ['12월 식단표.pdf']],
  [
    'sch-seyeon-m',
    9,
    '가정통신문',
    '겨울철 감염병(독감·노로바이러스) 예방 수칙 안내',
    ['감염병 예방 수칙.hwp'],
  ],
  ['sch-seyeon-m', 14, '설문', '2026학년도 학교 교육과정 만족도 조사 참여 안내', []],
  ['sch-seyeon-m', 20, '가정통신문', '교복 물려주기 행사 안내', ['교복 물려주기 신청서.hwp']],
  [
    'sch-chuncheon-e',
    0,
    '가정통신문',
    '겨울방학 돌봄교실 운영 및 신청 안내',
    ['돌봄교실 신청서.hwp'],
  ],
  ['sch-chuncheon-e', 2, '안내', '등하교 시간 교통안전 지도 협조 요청', []],
  ['sch-chuncheon-e', 5, '급식', '12월 급식 식단 안내', ['12월 식단표.pdf']],
  ['sch-chuncheon-e', 11, '가정통신문', '1학년 학부모 공개수업 안내', []],
  [
    'sch-wonju-h',
    1,
    '진로',
    '2027학년도 대학 수시모집 결과 및 정시 상담 안내',
    ['정시 상담 일정표.pdf'],
  ],
  ['sch-wonju-h', 4, '가정통신문', '겨울방학 자율학습실 운영 안내', []],
  ['sch-wonju-h', 8, '안내', '학생 개인정보 수집·이용 동의서 제출 안내', ['동의서.hwp']],
  ['sch-gangneung-m', 0, '가정통신문', '2학기 학부모 상담주간 운영 안내', ['상담 신청서.hwp']],
  ['sch-gangneung-m', 7, '안내', '겨울철 난방기 안전 사용 안내', []],
  ['sch-sokcho-e', 2, '가정통신문', '현장체험학습(속초 시립박물관) 실시 안내', ['참가 동의서.hwp']],
  ['sch-dunsan-m', 1, '가정통신문', '스마트기기 올바른 사용 교육 안내', []],
  ['sch-dunsan-m', 10, '급식', '급식비 지원 신청 안내', ['급식비 지원 신청서.hwp']],
  ['sch-daejeon-e', 3, '가정통신문', '방과후학교 수강료 환불 안내', []],
  [
    'sch-cheonan-h',
    0,
    '안내',
    '수학여행 사전 설명회 개최 안내',
    ['수학여행 일정표.pdf', '참가 동의서.hwp'],
  ],
  ['sch-gongju-e', 4, '가정통신문', '독서 골든벨 대회 참가 안내', []],
  ['sch-asan-m', 6, '가정통신문', '학생 건강검사(구강검진) 실시 안내', ['구강검진 안내문.pdf']],
];

function isoDaysAgo(days: number, hour: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, 10 + (days % 5) * 7, 0, 0);
  return d.toISOString();
}

function dateOnly(iso: string): string {
  const d = new Date(iso);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

const POSTS: Post[] = RAW_POSTS.map(([schoolId, daysAgo, category, title, files], i) => {
  const school = SCHOOLS.find((s) => s.id === schoolId)!;
  const seen = isoDaysAgo(daysAgo, 9 + (i % 7));
  const id = 1000 + i;
  return {
    id,
    school_id: schoolId,
    title,
    category,
    url: school.homepage,
    posted_at: dateOnly(seen),
    attachments: files.map((name, j) => ({
      name,
      url: `https://example.com/files/${id}-${j + 1}`,
    })),
    first_seen_at: seen,
  };
});

/**
 * 실제 네트워크처럼 조금 기다린다(로딩 화면 확인용).
 * 개발 중 오류 화면을 보려면 브라우저 콘솔에서 `globalThis.__MOCK_OFFLINE__ = true` 로 실패를 흉내 낸다.
 */
function delay<T>(value: T, ms = 250): Promise<T> {
  return new Promise((resolve, reject) =>
    setTimeout(() => {
      if ((globalThis as { __MOCK_OFFLINE__?: boolean }).__MOCK_OFFLINE__) {
        reject(new Error('가짜 데이터: 오프라인 흉내'));
      } else resolve(value);
    }, ms),
  );
}

/** 띄어쓰기·대소문자를 무시하고 비교 (예: "세연 중" → "세연중학교") */
function normalize(s: string): string {
  return s.replace(/\s+/g, '').toLowerCase();
}

function withSchool(post: Post): PostWithSchool {
  const s = SCHOOLS.find((x) => x.id === post.school_id)!;
  return { ...post, school: { id: s.id, name: s.name } };
}

export const mockRepository: NoticeRepository = {
  async searchSchools(query) {
    const q = normalize(query);
    const found = q
      ? SCHOOLS.filter((s) => normalize(`${s.name}${s.region ?? ''}`).includes(q))
      : SCHOOLS;
    return delay([...found].sort((a, b) => a.name.localeCompare(b.name, 'ko')));
  },

  async getSchools(ids) {
    return delay(
      SCHOOLS.filter((s) => ids.includes(s.id)),
      100,
    );
  },

  async listPosts(schoolIds, options) {
    const limit = options?.limit ?? 50;
    const list = POSTS.filter((p) => schoolIds.includes(p.school_id))
      .sort(
        (a, b) =>
          (b.posted_at ?? '').localeCompare(a.posted_at ?? '') ||
          b.first_seen_at.localeCompare(a.first_seen_at),
      )
      .slice(0, limit)
      .map(withSchool);
    return delay(list, 400);
  },

  async getPost(id) {
    const p = POSTS.find((x) => x.id === id);
    return delay(p ? withSchool(p) : null, 150);
  },
};
