// 앱 기기 등록 API
//   POST   /api/devices  { pushToken, platform, role, schoolIds }  → 등록(같은 토큰이면 덮어쓰기)
//   DELETE /api/devices  { pushToken }                             → 알림 끄기
// 앱은 로그인이 없어 인증 대신 입력 모양을 엄격하게 확인한다(lib/devices.js).
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { appMode, supabaseConfig } from "@/lib/config";
import { parseRegistration, registerDevice, unregisterDevice } from "@/lib/devices";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// 휴대폰 앱은 CORS 와 상관없지만, 앱의 웹 미리보기에서도 부를 수 있게 허용한다(쿠키는 쓰지 않음).
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const reply = (body, status = 200) => NextResponse.json(body, { status, headers: CORS });

function serviceDb() {
  const { url, serviceKey } = supabaseConfig();
  return createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function readJson(request) {
  const text = await request.text();
  if (text.length > 4000) throw new Error("요청이 너무 커요");
  return JSON.parse(text || "{}");
}

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

export async function POST(request) {
  let reg;
  try {
    reg = parseRegistration(await readJson(request));
  } catch (e) {
    return reply({ ok: false, error: e.message }, 400);
  }
  if (appMode() !== "supabase") return reply({ ok: true, saved: false, message: "개발용 모드라 저장하지 않았어요" });
  try {
    return reply({ ok: true, saved: true, ...(await registerDevice(serviceDb(), reg)) });
  } catch (e) {
    console.error("[devices] 등록 실패", e);
    return reply({ ok: false, error: "저장하지 못했어요" }, 500);
  }
}

export async function DELETE(request) {
  let body;
  try {
    body = await readJson(request);
  } catch (e) {
    return reply({ ok: false, error: e.message }, 400);
  }
  if (appMode() !== "supabase") return reply({ ok: true, saved: false });
  try {
    await unregisterDevice(serviceDb(), body?.pushToken);
    return reply({ ok: true });
  } catch (e) {
    return reply({ ok: false, error: e.message }, 400);
  }
}
