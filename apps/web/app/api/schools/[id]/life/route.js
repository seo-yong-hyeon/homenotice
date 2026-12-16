// 학교생활 정보 API (앱용)
//   GET /api/schools/<학교 id>/life?grade=1&class=3
//   → { school, today, meals, events, vacation, timetable, classes, errors }
// 학년·반은 앱 기기에만 저장된 값을 시간표를 고르는 데만 쓰고, 서버에 저장하지 않는다.
// 같은 주소의 응답은 Vercel 이 30분 동안 다시 써서 나이스에 같은 요청을 자꾸 보내지 않는다.
import { NextResponse } from "next/server";
import { getStore } from "@/lib/store";
import { getSchoolLife } from "@/lib/school-life";

export const runtime = "nodejs";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const HEADERS = {
  "Access-Control-Allow-Origin": "*", // 앱의 웹 미리보기에서도 부를 수 있게(쿠키는 쓰지 않음)
  "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=86400",
};

export async function GET(request, { params }) {
  const { id } = await params;
  if (!UUID_RE.test(String(id || ""))) {
    return NextResponse.json({ error: "학교를 찾을 수 없어요" }, { status: 404, headers: { "Access-Control-Allow-Origin": "*" } });
  }
  let school;
  try {
    school = await getStore().getSchool(id);
  } catch (e) {
    console.error("[life] 학교 읽기 실패", e);
    return NextResponse.json({ error: "잠시 뒤 다시 시도해 주세요" }, { status: 500, headers: { "Access-Control-Allow-Origin": "*" } });
  }
  if (!school || school.status !== "active") {
    return NextResponse.json({ error: "학교를 찾을 수 없어요" }, { status: 404, headers: { "Access-Control-Allow-Origin": "*" } });
  }
  const sp = new URL(request.url).searchParams;
  const life = await getSchoolLife(school, { grade: sp.get("grade"), class: sp.get("class") });
  return NextResponse.json(
    { school: { id: school.id, name: school.name, level: school.level || "" }, ...life },
    { headers: HEADERS },
  );
}
