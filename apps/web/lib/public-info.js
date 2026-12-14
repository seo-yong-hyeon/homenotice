// 공개 소개 페이지에 쓰는 정보.
// 앱 받기 주소·문의 이메일은 환경변수로 넣는다(없으면 "준비 중"으로 보여 준다). 코드를 고치지 않고 바꿀 수 있게.
import { env } from "./config.js";
import { getStore } from "./store/index.js";

/** 문의 이메일(개인정보 처리방침·학교 추가 요청에 공개). 운영자가 공개를 정한 주소. 환경변수로 바꿀 수 있다. */
export const CONTACT_EMAIL = env("NEXT_PUBLIC_CONTACT_EMAIL") || "syh13kr@gmail.com";

/** 사이트 주소(인쇄용 안내문 QR 에 들어간다). 도메인을 바꾸면 환경변수만 바꾸면 된다. */
export const SITE_URL = (env("NEXT_PUBLIC_SITE_URL") || "https://homenotice.vercel.app").replace(/\/+$/, "");

export function appLinks() {
  return {
    android: env("NEXT_PUBLIC_ANDROID_URL"),
    ios: env("NEXT_PUBLIC_IOS_URL"),
    contact: CONTACT_EMAIL,
  };
}

const LEVEL_ORDER = { 초: 1, 중: 2, 고: 3 };

/** 지금 알림을 받을 수 있는(운영 중인) 학교: 이름·지역만. 실패해도 소개 페이지는 떠야 하므로 빈 목록. */
export async function activeSchools() {
  try {
    const all = await getStore().listSchools();
    return all
      .filter((s) => s.status === "active")
      .map((s) => ({ id: s.id, name: s.name, region: s.region || "", level: s.level || "" }))
      .sort((a, b) => a.region.localeCompare(b.region, "ko") || (LEVEL_ORDER[a.level] ?? 9) - (LEVEL_ORDER[b.level] ?? 9) || a.name.localeCompare(b.name, "ko"));
  } catch {
    return [];
  }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * 웹에서 보는 학교 한 곳: 운영 중인 학교만, 숨긴 글은 빼고 최근 글 limit 개.
 * 학교 홈페이지에 이미 공개된 제목·작성일·첨부파일 링크만 보여 준다. 없거나 운영 중이 아니면 null.
 */
export async function publicSchool(id, { limit = 30 } = {}) {
  if (!UUID_RE.test(String(id || ""))) return null;
  const store = getStore();
  const s = await store.getSchool(id);
  if (!s || s.status !== "active") return null;
  const posts = (await store.listPosts({ schoolId: id, limit: limit + 20 }))
    .filter((p) => !p.hidden)
    .slice(0, limit)
    .map((p) => ({
      id: p.id,
      title: p.title,
      category: p.category || null,
      url: p.url,
      posted_at: p.posted_at || null,
      attachments: Array.isArray(p.attachments) ? p.attachments.filter((a) => a && a.url) : [],
    }));
  return { school: { id: s.id, name: s.name, region: s.region || "", level: s.level || "", homepage: s.homepage }, posts };
}

/**
 * 웹에서 보는 학교 공지 하나(/n/번호): 운영 중인 학교의 숨기지 않은 공지만. 없으면 null.
 * 운영자가 쓴 제목·내용·날짜와 학교 이름만 돌려준다.
 */
export async function publicNotice(id) {
  if (!/^\d{1,12}$/.test(String(id || ""))) return null;
  const n = await getStore().getNotice(Number(id));
  if (!n || n.hidden || n.school?.status !== "active") return null;
  return {
    id: n.id,
    title: n.title,
    body: n.body || "",
    posted_at: n.posted_at || null,
    school: { id: n.school.id, name: n.school.name, region: n.school.region || "", homepage: n.school.homepage },
  };
}

/** 지금까지 알림을 보낸 가정통신문 수. 못 읽으면 null(소개 페이지에서는 숨긴다). */
export async function noticeCount() {
  try {
    return (await getStore().publicStats()).notified;
  } catch {
    return null;
  }
}

/** 작성일이 기준일로부터 days 일 안이면 true ("새 글" 표시). 알림 규칙(최근 3일)과 같다. */
export function isRecent(postedAt, { now = new Date(), days = 3 } = {}) {
  if (!postedAt) return false;
  const d = new Date(`${String(postedAt).slice(0, 10)}T00:00:00+09:00`);
  if (Number.isNaN(d.getTime())) return false;
  return now.getTime() - d.getTime() < days * 86400000;
}

/** 학교 추가 신청 하루 최대 건수(장난 신청이 쌓이지 않게) */
export const REQUESTS_PER_DAY = 50;

/**
 * 학교 추가 신청 양식 검사. 개인정보 칸은 없다.
 * website 는 사람 눈에 안 보이는 칸(자동 프로그램이 채우면 거른다).
 * @returns {{ ok: true, value: {school_name, region, note} } | { ok: false, error: string, bot?: true }}
 */
export function validateSchoolRequest(form) {
  const get = (k) => String(form?.[k] ?? "").replace(/\s+/g, " ").trim();
  if (get("website")) return { ok: false, bot: true, error: "신청을 받지 못했어요." };
  const school_name = get("school_name");
  const region = get("region");
  const note = get("note");
  if (school_name.length < 2) return { ok: false, error: "학교 이름을 두 글자 이상 적어 주세요." };
  if (school_name.length > 60) return { ok: false, error: "학교 이름이 너무 길어요." };
  if (region.length > 30) return { ok: false, error: "지역은 30자까지 적을 수 있어요." };
  if (note.length > 300) return { ok: false, error: "한마디는 300자까지 적을 수 있어요." };
  return { ok: true, value: { school_name, region: region || null, note: note || null } };
}

/** 지역별로 묶기: [{ region, schools }] */
export function groupByRegion(schools) {
  const map = new Map();
  for (const s of schools) {
    const key = s.region || "기타";
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(s);
  }
  return [...map].map(([region, list]) => ({ region, schools: list }));
}

/** 바뀐 점 기록(새 것이 위). 소개 페이지 "새 소식"에 보인다. */
export const UPDATES = [
  {
    date: "2026-12-14",
    title: "새 이름 ‘컴알림’과 새 아이콘",
    items: ["하늘색·핑크 종 아이콘", "개인정보 처리방침 문의처·시행일 확정", "앱을 다시 설치하지 않아도 1~2분 만에 업데이트"],
  },
  {
    date: "2026-12-14",
    title: "소개 화면 새 단장",
    items: ["하루 흐름으로 보는 동작 방식", "알림 받는 학교 목록", "자주 묻는 질문"],
  },
  {
    date: "2026-12-09",
    title: "첫 학교 운영과 안드로이드 알림 시작",
    items: ["학교 홈페이지 자동 확인", "새 가정통신문 알림, 누르면 바로 내용으로", "설정 화면에서 알림 연결 상태 확인"],
  },
];
