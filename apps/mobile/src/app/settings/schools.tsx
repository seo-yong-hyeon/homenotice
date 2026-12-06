import { SchoolPicker } from '@/components/school-picker';
import { AppText } from '@/components/ui';
import { usePrefs } from '@/store/prefs';
import { Space } from '@/theme';

/** 설정 → 구독 학교 관리. 누르는 즉시 저장된다. */
export default function ManageSchools() {
  const { prefs, toggleSchool } = usePrefs();
  return (
    <>
      <AppText muted style={{ paddingHorizontal: Space.xl, paddingTop: Space.md }}>
        고른 학교 {prefs.schoolIds.length}개 · 누르면 바로 추가되거나 빠져요.
      </AppText>
      <SchoolPicker selected={prefs.schoolIds} onToggle={toggleSchool} />
    </>
  );
}
