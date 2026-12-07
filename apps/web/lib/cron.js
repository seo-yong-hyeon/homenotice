// 수집 알람(Supabase Cron)은 요청 헤더에 "Authorization: Bearer <CRON_SECRET>" 을 붙여 부른다.
import { timingSafeEqual } from "node:crypto";

export function isCronAuthorized(authorization, secret = process.env.CRON_SECRET) {
  if (!secret || !secret.trim()) return false; // 비밀 값이 없으면 아무도 못 부르게
  const expected = Buffer.from(`Bearer ${secret.trim()}`);
  const got = Buffer.from(String(authorization || ""));
  return got.length === expected.length && timingSafeEqual(got, expected);
}
