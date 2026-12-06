import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText, Button, Icon, Icons } from '@/components/ui';
import type { Role } from '@/data';
import { usePrefs } from '@/store/prefs';
import { MaxContentWidth, Space, useColors } from '@/theme';

/** 첫 실행 1단계: 학부모/학생 고르기 (건너뛸 수 있음) */
export default function OnboardingRole() {
  const c = useColors();
  const { prefs, update } = usePrefs();

  const choose = (role: Role | null) => {
    update({ role });
    router.push('/onboarding/schools');
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.background }}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={[styles.logo, { backgroundColor: c.primary }]}>
          <Icon name={Icons.bell} size={40} color={c.primaryText} />
        </View>
        <AppText variant="display" style={styles.center}>
          가정통신문 알림
        </AppText>
        <AppText muted style={[styles.center, { marginTop: Space.sm }]}>
          학교 홈페이지에 새 가정통신문이 올라오면{'\n'}바로 알려 드려요.
        </AppText>

        <View style={[styles.privacy, { backgroundColor: c.surfaceMuted }]}>
          <Icon name={Icons.lock} size={20} color={c.textSecondary} />
          <AppText variant="caption" muted style={{ flex: 1 }}>
            가입이나 로그인이 없어요. 이름·전화번호 같은 개인정보를 받지 않아요.
          </AppText>
        </View>

        <AppText variant="title" style={{ marginTop: Space.xxl, marginBottom: Space.md }}>
          누가 쓰시나요?
        </AppText>

        <RoleCard
          icon={Icons.parent}
          title="학부모"
          desc="자녀 학교의 통신문을 받아요"
          selected={prefs.role === 'parent'}
          onPress={() => choose('parent')}
        />
        <RoleCard
          icon={Icons.student}
          title="학생"
          desc="우리 학교 통신문을 받아요"
          selected={prefs.role === 'student'}
          onPress={() => choose('student')}
        />

        <Button
          label="건너뛰기"
          kind="ghost"
          style={{ marginTop: Space.lg }}
          onPress={() => choose(null)}
          accessibilityHint="역할을 고르지 않고 학교 고르기로 넘어갑니다"
        />
      </ScrollView>
    </SafeAreaView>
  );
}

function RoleCard({
  icon,
  title,
  desc,
  selected,
  onPress,
}: {
  icon: (typeof Icons)[keyof typeof Icons];
  title: string;
  desc: string;
  selected: boolean;
  onPress: () => void;
}) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${desc}`}
      style={({ pressed }) => [
        styles.roleCard,
        {
          backgroundColor: selected ? c.primarySoft : c.surface,
          borderColor: selected ? c.primary : c.border,
          opacity: pressed ? 0.85 : 1,
        },
      ]}>
      <View style={[styles.roleIcon, { backgroundColor: c.primarySoft }]}>
        <Icon name={icon} size={30} color={c.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <AppText variant="title">{title}</AppText>
        <AppText variant="caption" muted>
          {desc}
        </AppText>
      </View>
      <Icon name={Icons.chevron} size={26} color={c.textSecondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Space.xl,
    paddingTop: Space.xxl * 1.5,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  logo: {
    width: 80,
    height: 80,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: Space.lg,
  },
  center: { textAlign: 'center' },
  privacy: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
    padding: Space.md,
    borderRadius: 12,
    marginTop: Space.xl,
  },
  roleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.lg,
    padding: Space.lg,
    minHeight: 88,
    borderRadius: 18,
    borderWidth: 1.5,
    marginBottom: Space.md,
  },
  roleIcon: {
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
