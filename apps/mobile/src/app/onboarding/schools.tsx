import { useState } from 'react';
import { View } from 'react-native';

import { SchoolPicker } from '@/components/school-picker';
import { AppText, Button } from '@/components/ui';
import { usePrefs } from '@/store/prefs';
import { Space } from '@/theme';

/** 첫 실행 2단계: 학교 검색해서 여러 개 고르기 */
export default function OnboardingSchools() {
  const { prefs, update } = usePrefs();
  const [selected, setSelected] = useState<string[]>(prefs.schoolIds);

  const toggle = (id: string) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const finish = () => {
    // onboarded 가 true 가 되면 _layout 의 Stack.Protected 가 알아서 홈으로 보낸다.
    update({ schoolIds: selected, onboarded: true });
  };

  return (
    <View style={{ flex: 1 }}>
      <AppText muted style={{ paddingHorizontal: Space.xl, paddingTop: Space.md }}>
        알림을 받을 학교를 모두 골라 주세요. 형제자매가 다른 학교에 다니면 여러 개를 고를 수 있어요.
      </AppText>
      <SchoolPicker
        selected={selected}
        onToggle={toggle}
        footer={
          <Button
            label={selected.length ? `${selected.length}개 학교로 시작하기` : '학교를 골라 주세요'}
            disabled={!selected.length}
            onPress={finish}
          />
        }
      />
    </View>
  );
}
