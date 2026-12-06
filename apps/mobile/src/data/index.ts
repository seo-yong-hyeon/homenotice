import { mockRepository } from './mock';
import type { NoticeRepository } from './repository';

export * from './types';
export type { NoticeRepository } from './repository';
export { deviceApi } from './device-api';

/**
 * 화면들이 쓰는 데이터 출처.
 * TODO(Supabase): supabase.ts 에 NoticeRepository 를 구현하고
 *   EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY 가 있으면 그것을 쓰도록 바꾼다.
 *   (앱에는 anon key 만 넣는다. service role key 는 절대 넣지 않는다.)
 */
export const repo: NoticeRepository = mockRepository;
