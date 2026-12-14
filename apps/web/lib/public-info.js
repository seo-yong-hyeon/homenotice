// 공개 소개 페이지에 쓰는 정보.
// 앱 받기 주소·문의 이메일은 환경변수로 넣는다(없으면 "준비 중"으로 보여 준다). 코드를 고치지 않고 바꿀 수 있게.
import { env } from "./config.js";
import { getStore } from "./store/index.js";

export function appLinks() {
  return {
    android: env("NEXT_PUBLIC_ANDROID_URL"),
    ios: env("NEXT_PUBLIC_IOS_URL"),
    contact: env("NEXT_PUBLIC_CONTACT_EMAIL"),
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
    title: "소개 화면 새 단장",
    items: ["하루 흐름으로 보는 동작 방식", "알림 받는 학교 목록", "자주 묻는 질문"],
  },
  {
    date: "2026-12-09",
    title: "첫 학교 운영과 안드로이드 알림 시작",
    items: ["학교 홈페이지 자동 확인", "새 가정통신문 알림, 누르면 바로 내용으로", "설정 화면에서 알림 연결 상태 확인"],
  },
];
