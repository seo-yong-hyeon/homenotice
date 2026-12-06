// 로그인(세션 쿠키)용 Supabase 클라이언트. anon key 를 쓰며, 로그인한 운영자가 누구인지 확인하는 데만 쓴다.
// 데이터 읽기·쓰기는 lib/store/supabase.js(service role)가 한다.
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabaseConfig } from "../config.js";

export async function createAuthClient() {
  const cfg = supabaseConfig();
  if (!cfg) return null;
  const store = await cookies();
  return createServerClient(cfg.url, cfg.anonKey, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // 서버 컴포넌트에서는 쿠키를 쓸 수 없다. 세션 갱신은 proxy.js 가 맡는다.
        }
      },
    },
  });
}
