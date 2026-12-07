import { mockRepository } from './mock';
import type { NoticeRepository } from './repository';
import { createSupabaseRepository } from './supabase';

export * from './types';
export type { NoticeRepository } from './repository';
export { deviceApi } from './device-api';

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

/** 실제 서버(Supabase)에 연결됐는지. false 면 가짜 데이터로 동작한다. */
export const usingRealData = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

/**
 * 화면들이 쓰는 데이터 출처.
 * EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY 가 있으면 Supabase, 없으면 가짜 데이터.
 * (앱에는 anon key 만 넣는다. service role key 는 절대 넣지 않는다.)
 */
export const repo: NoticeRepository = usingRealData
  ? createSupabaseRepository(SUPABASE_URL!, SUPABASE_ANON_KEY!)
  : mockRepository;
