import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState, type ReactNode } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';

import { AppText, Card, Icon, Icons, SectionTitle } from '@/components/ui';
import { repo, type Role, type School } from '@/data';
import { appVersion, PRIVACY_URL, SITE_URL } from '@/lib/config';
import { usePushStatus } from '@/lib/use-push-sync';
import { usePrefs, type ColorMode, type TextScale } from '@/store/prefs';
import { MaxContentWidth, MinTouch, Space, useColors, useFontScale } from '@/theme';

/** 설정: 구독 학교, 알림, 역할, 개인정보 처리방침, 버전 */
export default function Settings() {
  const c = useColors();
  const fs = useFontScale();
  const { prefs, update, reset } = usePrefs();
  const push = usePushStatus();
  // 알림 연결 상태: 휴대폰에서만 보여 준다(웹 미리보기는 알림을 받을 수 없음).
  const pushNote = !prefs.notificationsEnabled
    ? null
    : push === null
      ? Platform.OS === 'web'
        ? null
        : '알림 연결을 확인하는 중입니다…'
      : push.ok
        ? '알림이 연결되었습니다. 새 가정통신문이 올라오면 알려 드려요.'
        : push.message;
  const [schools, setSchools] = useState<School[]>([]);

  useEffect(() => {
    repo
      .getSchools(prefs.schoolIds)
      .then(setSchools)
      .catch(() => setSchools([]));
  }, [prefs.schoolIds]);

  const confirmReset = () => {
    const msg = '고른 학교와 설정을 모두 지우고 첫 화면으로 돌아갈까요?';
    const doReset = () => reset(); // Stack.Protected 가 첫 실행 화면으로 보낸다
    if (Platform.OS === 'web') {
      if (window.confirm(msg)) doReset();
    } else {
      Alert.alert('처음부터 다시 설정', msg, [
        { text: '취소', style: 'cancel' },
        { text: '지우기', style: 'destructive', onPress: doReset },
      ]);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <SectionTitle>구독 학교</SectionTitle>
      <Card>
        {schools.map((s) => (
          <Row key={s.id} icon={Icons.school} label={s.name} sub={s.region ?? undefined} />
        ))}
        <Row
          icon={Icons.add}
          label={schools.length ? '학교 추가·빼기' : '학교 고르기'}
          accent
          chevron
          last
          onPress={() => router.push('/settings/schools')}
        />
      </Card>

      <SectionTitle>알림</SectionTitle>
      <Card>
        <Row
          icon={Icons.bell}
          label="새 통신문 알림 받기"
          last={!pushNote && !prefs.notificationsEnabled}
          right={
            <Switch
              value={prefs.notificationsEnabled}
              onValueChange={(v) => update({ notificationsEnabled: v })}
              accessibilityLabel="새 통신문 알림 받기"
              trackColor={{ true: c.primary, false: c.border }}
              thumbColor="#FFFFFF"
              // 웹 미리보기의 켜짐 동그라미 색
              {...(Platform.OS === 'web' ? { activeThumbColor: '#FFFFFF' } : {})}
            />
          }
        />
        {prefs.notificationsEnabled ? (
          <Row
            icon={Icons.calendar}
            label="학사일정 알림"
            sub="전날 저녁에 쉬는 날·방학·시험·큰 행사, 일정이 바뀌면 알려 드려요"
            last={!pushNote}
            right={
              <Switch
                value={prefs.scheduleAlerts}
                onValueChange={(v) => update({ scheduleAlerts: v })}
                accessibilityLabel="학사일정 알림"
                trackColor={{ true: c.primary, false: c.border }}
                thumbColor="#FFFFFF"
                {...(Platform.OS === 'web' ? { activeThumbColor: '#FFFFFF' } : {})}
              />
            }
          />
        ) : null}
        {pushNote ? (
          <View style={[styles.notice, { backgroundColor: c.surfaceMuted }]}>
            <Icon name={Icons.info} size={20} color={c.textSecondary} />
            <AppText variant="caption" muted style={{ flex: 1 }}>
              {pushNote}
            </AppText>
          </View>
        ) : null}
      </Card>

      <SectionTitle>누가 쓰나요 (선택)</SectionTitle>
      <Segmented<Role | null>
        label="누가 쓰나요"
        value={prefs.role}
        onChange={(role) => update({ role })}
        options={[
          { v: 'parent', label: '학부모' },
          { v: 'student', label: '학생' },
          { v: null, label: '고르지 않음' },
        ]}
      />

      <SectionTitle>글자 크기</SectionTitle>
      <Segmented<TextScale>
        label="글자 크기"
        value={prefs.textScale}
        onChange={(textScale) => update({ textScale })}
        options={[
          { v: 1, label: '보통', size: 17 },
          { v: 1.15, label: '크게', size: 20 },
          { v: 1.3, label: '아주 크게', size: 22 },
        ]}
      />

      <SectionTitle>화면 밝기</SectionTitle>
      <Segmented<ColorMode>
        label="화면 밝기"
        value={prefs.colorMode}
        onChange={(colorMode) => update({ colorMode })}
        options={[
          { v: 'system', label: '자동' },
          { v: 'light', label: '밝게' },
          { v: 'dark', label: '어둡게' },
        ]}
      />
      <AppText variant="caption" muted style={{ marginTop: Space.xs, marginHorizontal: Space.xs }}>
        자동은 휴대폰의 밝은/어두운 화면 설정을 따라가요.
      </AppText>

      <SectionTitle>도움말</SectionTitle>
      <Card>
        <Row
          icon={Icons.info}
          label="자주 묻는 질문"
          sub="알림이 안 올 때, 첨부파일이 안 열릴 때"
          chevron
          onPress={() => openPage(SITE_URL && `${SITE_URL}/#faq`, '도움말')}
        />
        <Row
          icon={Icons.school}
          label="우리 학교가 없어요"
          sub="알림 받는 학교 목록과 추가 요청 방법"
          chevron
          last
          onPress={() => openPage(SITE_URL && `${SITE_URL}/#schools`, '학교 목록')}
        />
      </Card>

      <SectionTitle>정보</SectionTitle>
      <Card>
        <Row
          icon={Icons.lock}
          label="개인정보 처리방침"
          chevron
          onPress={() => openPage(PRIVACY_URL, '개인정보 처리방침')}
        />
        <Row icon={Icons.info} label="버전" right={<AppText muted>{appVersion()}</AppText>} last />
      </Card>

      <AppText variant="caption" muted style={styles.footnote}>
        이 앱은 가입이나 로그인이 없어요. 알림을 보내기 위한 기기 알림 주소(푸시 토큰), 고른 학교,
        고른 역할만 저장해요.
      </AppText>

      <Pressable
        onPress={confirmReset}
        accessibilityRole="button"
        style={({ pressed }) => [styles.resetButton, { opacity: pressed ? 0.6 : 1 }]}>
        <Text style={{ color: c.danger, fontSize: fs(16), fontWeight: '600' }}>
          처음부터 다시 설정
        </Text>
      </Pressable>
    </ScrollView>
  );
}

/** 소개 사이트의 한 쪽을 앱 안 브라우저로 연다. 주소가 아직 없으면 준비 중 안내. */
function openPage(url: string | null, what: string) {
  if (url) {
    WebBrowser.openBrowserAsync(url);
    return;
  }
  const msg = `${what} 페이지를 준비하고 있어요.`;
  if (Platform.OS === 'web') window.alert(msg);
  else Alert.alert('준비 중', msg);
}

function Row({
  icon,
  label,
  sub,
  right,
  chevron,
  accent,
  last,
  onPress,
}: {
  icon: (typeof Icons)[keyof typeof Icons];
  label: string;
  sub?: string;
  right?: ReactNode;
  chevron?: boolean;
  accent?: boolean;
  last?: boolean;
  onPress?: () => void;
}) {
  const c = useColors();
  const color = accent ? c.primary : c.text;
  const body = (
    <>
      <Icon name={icon} size={24} color={accent ? c.primary : c.textSecondary} />
      <View style={{ flex: 1 }}>
        <AppText style={{ color, fontWeight: accent ? '700' : '500' }}>{label}</AppText>
        {sub ? (
          <AppText variant="caption" muted>
            {sub}
          </AppText>
        ) : null}
      </View>
      {right}
      {chevron && <Icon name={Icons.chevron} size={24} color={c.textSecondary} />}
    </>
  );
  const rowStyle = [
    styles.row,
    !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border },
  ];
  if (!onPress) return <View style={rowStyle}>{body}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [...rowStyle, pressed && { backgroundColor: c.surfaceMuted }]}>
      {body}
    </Pressable>
  );
}

/** 몇 개 중 하나 고르기 (예: 학부모 / 학생 / 고르지 않음) */
function Segmented<T>({
  options,
  value,
  onChange,
  label,
}: {
  options: { v: T; label: string; size?: number }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  const c = useColors();
  const fs = useFontScale();
  return (
    <View
      style={[styles.segment, { backgroundColor: c.surfaceMuted }]}
      accessibilityRole="radiogroup"
      accessibilityLabel={label}>
      {options.map((o) => {
        const on = o.v === value;
        return (
          <Pressable
            key={o.label}
            onPress={() => onChange(o.v)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            style={[
              styles.segmentItem,
              on && { backgroundColor: c.surface, borderColor: c.primary, borderWidth: 1.5 },
            ]}>
            <Text
              style={{
                fontSize: o.size ?? fs(17),
                fontWeight: on ? '700' : '500',
                color: on ? c.primary : c.textSecondary,
              }}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Space.lg,
    paddingBottom: Space.xxl * 2,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    paddingHorizontal: Space.lg,
    paddingVertical: Space.sm,
    minHeight: MinTouch + 8,
  },
  notice: {
    flexDirection: 'row',
    gap: Space.sm,
    padding: Space.md,
    margin: Space.md,
    marginTop: 0,
    borderRadius: 12,
  },
  segment: { flexDirection: 'row', borderRadius: 14, padding: 4, gap: 4 },
  segmentItem: {
    flex: 1,
    minHeight: MinTouch - 4,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footnote: { marginTop: Space.xl, marginHorizontal: Space.xs },
  resetButton: {
    marginTop: Space.xl,
    minHeight: MinTouch,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
