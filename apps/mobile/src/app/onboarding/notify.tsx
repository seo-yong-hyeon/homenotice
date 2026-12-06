import { useState } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';

import { AppText, Button, Icon, Icons } from '@/components/ui';
import { registerForPushAsync } from '@/lib/push';
import { usePrefs } from '@/store/prefs';
import { MaxContentWidth, Space, useColors } from '@/theme';

/**
 * 첫 실행 3단계: 알림 허락 안내.
 * 휴대폰의 "알림 허용" 창은 한 번 거절하면 앱에서 다시 띄울 수 없다.
 * 그래서 먼저 왜 필요한지 설명하고, 사용자가 "알림 받기" 를 누를 때만 그 창을 띄운다.
 */
export default function OnboardingNotify() {
  const c = useColors();
  const { update } = usePrefs();
  const [busy, setBusy] = useState(false);

  // onboarded 가 true 가 되면 _layout 의 Stack.Protected 가 홈으로 보낸다.
  const accept = async () => {
    setBusy(true);
    await registerForPushAsync(); // 거절·웹이어도 진행. 결과는 설정 화면에서 안내한다.
    update({ notificationsEnabled: true, onboarded: true });
  };
  const later = () => update({ notificationsEnabled: false, onboarded: true });

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={[styles.icon, { backgroundColor: c.primarySoft }]}>
        <Icon name={Icons.bell} size={44} color={c.primary} />
      </View>
      <AppText variant="heading" style={styles.center} accessibilityRole="header">
        새 통신문이 올라오면{'\n'}알려 드릴까요?
      </AppText>

      <View style={{ gap: Space.md, marginTop: Space.xl }}>
        <Point text="고른 학교에 새 가정통신문이 올라올 때만 알려요." />
        <Point text="광고나 다른 알림은 보내지 않아요." />
        <Point text="설정에서 언제든 끌 수 있어요." />
      </View>

      <View style={{ gap: Space.sm, marginTop: Space.xxl }}>
        <Button
          label={busy ? '잠시만요…' : '알림 받기'}
          icon={Icons.bell}
          onPress={accept}
          disabled={busy}
        />
        <Button label="나중에 하기" kind="ghost" onPress={later} disabled={busy} />
      </View>
      {Platform.OS === 'web' ? (
        <AppText variant="caption" muted style={[styles.center, { marginTop: Space.md }]}>
          웹 미리보기에서는 실제 알림이 오지 않아요.
        </AppText>
      ) : null}
    </ScrollView>
  );
}

function Point({ text }: { text: string }) {
  const c = useColors();
  return (
    <View style={styles.point}>
      <Icon name={Icons.checked} size={24} color={c.success} />
      <AppText style={{ flex: 1 }}>{text}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Space.xl,
    paddingTop: Space.xxl,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  icon: {
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: Space.xl,
  },
  center: { textAlign: 'center' },
  point: { flexDirection: 'row', alignItems: 'flex-start', gap: Space.md },
});
