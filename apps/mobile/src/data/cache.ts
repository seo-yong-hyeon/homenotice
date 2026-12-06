import AsyncStorage from '@react-native-async-storage/async-storage';

import type { PostWithSchool, School } from './types';

/**
 * 마지막으로 받은 홈 목록을 기기에 보관한다.
 * - 앱을 켜자마자 지난 목록을 먼저 보여 주고(기다림 줄이기),
 * - 인터넷이 끊겨도 마지막 목록은 볼 수 있게 한다.
 * 학교 홈페이지 글 목록일 뿐 개인정보는 없다.
 */
export type HomeSnapshot = {
  schoolKey: string; // 어떤 학교 조합의 목록인지
  savedAt: string; // ISO
  posts: PostWithSchool[];
  schools: School[];
};

const KEY = 'homenotice.home-cache.v1';

export async function loadHomeSnapshot(schoolKey: string): Promise<HomeSnapshot | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return null;
    const snap = JSON.parse(raw) as HomeSnapshot;
    return snap.schoolKey === schoolKey ? snap : null;
  } catch {
    return null;
  }
}

export async function saveHomeSnapshot(snap: Omit<HomeSnapshot, 'savedAt'>): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify({ ...snap, savedAt: new Date().toISOString() }));
  } catch {
    // 저장 공간 부족 등 — 보관은 덤이므로 무시
  }
}
