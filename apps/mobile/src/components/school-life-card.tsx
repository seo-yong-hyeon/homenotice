import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Icon, Icons } from '@/components/ui';
import { dayLabel, rangeLabel, vacationLine, type SchoolLife } from '@/data/school-life';
import { useSchoolLife } from '@/lib/use-school-life';
import { Space, useColors } from '@/theme';

/** 오늘(또는 다음 학교 가는 날)의 것을 고른다. 주말이면 월요일 것. */
export function pickDay<T extends { date: string }>(items: T[], today: string): T | null {
  return items.find((x) => x.date >= today) ?? null;
}

/** '오늘' / '내일' / '12월 21일 (월)' */
export function whenLabel(date: string, today: string): string {
  if (date === today) return '오늘';
  const t = new Date(`${today}T00:00:00`);
  t.setDate(t.getDate() + 1);
  const tomorrow = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
  return date === tomorrow ? '내일' : dayLabel(date);
}

/** 다가오는 행사(방학은 D-day 로 따로 보이므로 뺀다) */
export function upcomingEvents(life: SchoolLife) {
  return life.events.filter((e) => e.end >= life.today && !/방학$/.test(e.name));
}

/**
 * 홈 위쪽 "학교생활" 요약 카드: 방학 D-day · 급식 · 시간표 · 다음 일정.
 * 누르면 학교생활 화면(/school/<id>)으로 간다.
 */
export function SchoolLifeCard({
  schoolId,
  schoolName,
}: {
  schoolId: string;
  schoolName?: string;
}) {
  const c = useColors();
  const { life, state, gradeClass } = useSchoolLife(schoolId);

  // 불러오기 전이거나 못 불러왔거나, 나이스 코드가 없는 학교면 카드를 숨긴다(통신문 목록은 그대로).
  if (state !== 'ready' || !life || !life.available) return null;

  const meal = pickDay(life.meals, life.today);
  const day = life.timetable ? pickDay(life.timetable.week, life.today) : null;
  const next = upcomingEvents(life)[0];

  const open = () => router.push({ pathname: '/school/[id]', params: { id: schoolId } });

  return (
    <Pressable
      onPress={open}
      accessibilityRole="button"
      accessibilityLabel={`${schoolName ?? '학교'} 급식·시간표·학사일정 보기`}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: c.surface, borderColor: c.border, opacity: pressed ? 0.85 : 1 },
      ]}>
      <View style={styles.head}>
        <AppText variant="title" style={{ flex: 1 }} numberOfLines={1}>
          {schoolName ? `${schoolName} 학교생활` : '학교생활'}
        </AppText>
        <Icon name={Icons.chevron} size={22} color={c.textSecondary} />
      </View>

      {life.exam || life.vacation ? (
        <View style={styles.ddays}>
          {life.exam ? (
            <View style={[styles.vacation, { backgroundColor: c.warnSoft }]}>
              <Icon name={Icons.exam} size={20} color={c.warnText} />
              <AppText style={{ color: c.warnText, fontWeight: '800' }}>
                {vacationLine(life.exam)}
              </AppText>
            </View>
          ) : null}
          {life.vacation ? (
            <View style={[styles.vacation, { backgroundColor: c.primarySoft }]}>
              <Icon name={Icons.vacation} size={20} color={c.primary} />
              <AppText style={{ color: c.primary, fontWeight: '800' }}>
                {vacationLine(life.vacation)}
              </AppText>
            </View>
          ) : null}
        </View>
      ) : null}

      <Row icon={Icons.meal} label={meal ? `${whenLabel(meal.date, life.today)} 급식` : '급식'}>
        {meal ? meal.dishes.map((d) => d.name).join(' · ') : '이번 주 급식 정보가 없어요'}
      </Row>

      <Row
        icon={Icons.clock}
        label={
          day && gradeClass
            ? `${whenLabel(day.date, life.today)} 시간표 (${gradeClass.grade}-${gradeClass.class})`
            : '시간표'
        }>
        {!gradeClass
          ? '눌러서 학년·반을 고르면 시간표가 보여요'
          : day
            ? day.periods.map((p) => `${p.period} ${p.subject}`).join(' · ')
            : '이번 주 시간표가 아직 없어요'}
      </Row>

      {next ? (
        <Row icon={Icons.calendar} label="다음 일정">
          {next.name} · {rangeLabel(next)}
        </Row>
      ) : null}
    </Pressable>
  );
}

function Row({
  icon,
  label,
  children,
}: {
  icon: (typeof Icons)[keyof typeof Icons];
  label: string;
  children: React.ReactNode;
}) {
  const c = useColors();
  return (
    <View style={styles.row}>
      <Icon name={icon} size={20} color={c.textSecondary} />
      <View style={{ flex: 1 }}>
        <AppText variant="caption" muted>
          {label}
        </AppText>
        <AppText numberOfLines={2}>{children}</AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Space.lg,
    gap: Space.md,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: Space.sm },
  ddays: { flexDirection: 'row', flexWrap: 'wrap', gap: Space.sm },
  vacation: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
    paddingHorizontal: Space.md,
    paddingVertical: Space.sm,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  row: { flexDirection: 'row', gap: Space.md, alignItems: 'flex-start' },
});
