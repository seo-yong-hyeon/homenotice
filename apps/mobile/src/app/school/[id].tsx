import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { pickDay, upcomingEvents, whenLabel } from '@/components/school-life-card';
import {
  AppText,
  Button,
  Card,
  Icon,
  Icons,
  LoadingView,
  SectionTitle,
  StateView,
} from '@/components/ui';
import {
  dayLabel,
  dDay,
  rangeLabel,
  weekdayOf,
  type SchoolLife,
  type Vacation,
  type TimetableDay,
} from '@/data/school-life';
import { allergyNames } from '@/lib/allergy';
import { formatShortDate } from '@/lib/date';
import { useSchoolLife } from '@/lib/use-school-life';
import { usePrefs } from '@/store/prefs';
import { MaxContentWidth, MinTouch, Space, useColors, useFontScale } from '@/theme';

/** 학교생활: 방학 D-day · 시간표 · 급식 · 학사일정 */
export default function SchoolLifeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { life, state, offlineSince, reload } = useSchoolLife(id);
  const [refreshing, setRefreshing] = useState(false);
  const c = useColors();

  const title = life?.school.name ?? '학교생활';
  const header = <Stack.Screen options={{ title }} />;

  if (state === 'loading' && !life) {
    return (
      <>
        {header}
        <LoadingView label="학교생활 정보를 불러오는 중…" />
      </>
    );
  }
  if (!life) {
    return (
      <>
        {header}
        <StateView
          icon={Icons.offline}
          title="학교생활 정보를 불러오지 못했어요"
          message="인터넷 연결을 확인한 뒤 다시 시도해 주세요."
          action={<Button label="다시 시도" icon={Icons.refresh} onPress={reload} />}
        />
      </>
    );
  }
  if (!life.available) {
    return (
      <>
        {header}
        <StateView
          icon={Icons.info}
          title="이 학교는 아직 준비 중이에요"
          message="급식·시간표·학사일정은 나이스에 등록된 학교만 볼 수 있어요."
        />
      </>
    );
  }

  return (
    <>
      {header}
      <ScrollView
        contentContainerStyle={styles.page}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              reload();
              setTimeout(() => setRefreshing(false), 800);
            }}
            tintColor={c.primary}
            colors={[c.primary]}
          />
        }>
        {offlineSince ? (
          <AppText variant="caption" muted accessibilityRole="alert">
            인터넷에 연결되지 않아 {formatShortDate(offlineSince)}에 받은 정보를 보여 드려요.
          </AppText>
        ) : null}
        {life.errors.length ? (
          <AppText variant="caption" muted>
            {life.errors.join('·')} 정보를 잠시 받지 못했어요. 아래로 당겨 다시 불러오세요.
          </AppText>
        ) : null}

        <DDayCards life={life} />
        <TimetableSection life={life} />
        <MealSection life={life} />
        <EventSection life={life} />

        <AppText variant="caption" muted style={{ marginTop: Space.md }}>
          나이스 교육정보 개방포털에 학교가 올린 자료예요. 학교 사정에 따라 바뀔 수 있어요.
        </AppText>
      </ScrollView>
    </>
  );
}

/* 시험·방학 D-day -------------------------------------------------------- */

/** 시험(있으면 먼저)과 방학 D-day */
function DDayCards({ life }: { life: SchoolLife }) {
  const c = useColors();
  return (
    <>
      {life.exam ? (
        <DDayCard item={life.exam} icon={Icons.exam} bg={c.warnSoft} fg={c.warnText} />
      ) : null}
      {life.vacation ? (
        <DDayCard item={life.vacation} icon={Icons.vacation} bg={c.primarySoft} fg={c.primary} />
      ) : null}
    </>
  );
}

function DDayCard({
  item: v,
  icon,
  bg,
  fg,
}: {
  item: Vacation;
  icon: (typeof Icons)[keyof typeof Icons];
  bg: string;
  fg: string;
}) {
  const fs = useFontScale();
  return (
    <View
      style={[styles.vacation, { backgroundColor: bg }]}
      accessible
      accessibilityLabel={
        v.status === 'upcoming'
          ? `${v.name}까지 ${v.days}일 남았어요`
          : `${v.name} 중, 끝나기까지 ${v.days}일`
      }>
      <Icon name={icon} size={32} color={fg} />
      <View style={{ flex: 1 }}>
        <AppText variant="caption" style={{ color: fg, fontWeight: '700' }}>
          {v.status === 'upcoming' ? `${v.name}까지` : `${v.name} 중 · 끝나기까지`}
        </AppText>
        <Text style={{ color: fg, fontSize: fs(34), fontWeight: '900' }}>{dDay(v.days)}</Text>
        <AppText variant="caption" muted>
          {rangeLabel(v)}
        </AppText>
      </View>
    </View>
  );
}

/* 시간표 ---------------------------------------------------------------- */

function TimetableSection({ life }: { life: SchoolLife }) {
  const { prefs, update } = usePrefs();
  const chosen = prefs.classes?.[life.school.id];
  const [picking, setPicking] = useState(false);
  const week = life.timetable?.week ?? [];
  const first = pickDay(week, life.today);
  const [selected, setSelected] = useState<string | null>(null);
  const day: TimetableDay | null = week.find((d) => d.date === selected) ?? first;

  const choose = (grade: string, klass: string) => {
    update({ classes: { ...(prefs.classes ?? {}), [life.school.id]: { grade, class: klass } } });
    setPicking(false);
  };

  const hasClasses = Object.keys(life.classes).length > 0;

  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <SectionTitle>
          시간표{chosen ? ` · ${chosen.grade}학년 ${chosen.class}반` : ''}
        </SectionTitle>
        {chosen && hasClasses && !picking ? (
          <LinkButton label="학년·반 바꾸기" onPress={() => setPicking(true)} />
        ) : null}
      </View>

      {!chosen || picking ? (
        hasClasses ? (
          <ClassPicker classes={life.classes} value={chosen} onChoose={choose} />
        ) : (
          <Card style={styles.box}>
            <AppText muted>나이스에 반 정보가 아직 없어 시간표를 볼 수 없어요.</AppText>
          </Card>
        )
      ) : week.length === 0 ? (
        <Card style={styles.box}>
          <AppText muted>이번 주 시간표가 아직 올라오지 않았어요.</AppText>
        </Card>
      ) : (
        <Card style={styles.box}>
          <View style={styles.dayTabs} accessibilityRole="tablist">
            {week.map((d) => (
              <Chip
                key={d.date}
                label={weekdayOf(d.date)}
                on={d.date === day?.date}
                onPress={() => setSelected(d.date)}
                a11y={dayLabel(d.date)}
              />
            ))}
          </View>
          {day ? (
            <>
              <AppText variant="caption" muted>
                {whenLabel(day.date, life.today) === '오늘' ? '오늘 · ' : ''}
                {dayLabel(day.date)}
              </AppText>
              {day.periods.map((p) => (
                <View key={p.period} style={styles.period}>
                  <AppText variant="caption" muted style={styles.periodNo}>
                    {p.period}교시
                  </AppText>
                  <AppText style={{ flex: 1, fontWeight: '600' }}>{p.subject}</AppText>
                </View>
              ))}
            </>
          ) : null}
        </Card>
      )}
      {chosen ? null : (
        <AppText variant="caption" muted>
          학년·반은 이 휴대폰에만 저장돼요.
        </AppText>
      )}
    </View>
  );
}

function ClassPicker({
  classes,
  value,
  onChoose,
}: {
  classes: Record<string, string[]>;
  value?: { grade: string; class: string };
  onChoose: (grade: string, klass: string) => void;
}) {
  const grades = Object.keys(classes);
  const [grade, setGrade] = useState<string>(value?.grade ?? grades[0]);
  return (
    <Card style={styles.box}>
      <AppText>몇 학년 몇 반인가요?</AppText>
      <View style={styles.chips}>
        {grades.map((g) => (
          <Chip key={g} label={`${g}학년`} on={g === grade} onPress={() => setGrade(g)} />
        ))}
      </View>
      <View style={styles.chips}>
        {(classes[grade] ?? []).map((k) => (
          <Chip
            key={k}
            label={`${k}반`}
            on={value?.grade === grade && value?.class === k}
            onPress={() => onChoose(grade, k)}
          />
        ))}
      </View>
    </Card>
  );
}

/* 급식 ------------------------------------------------------------------ */

function MealSection({ life }: { life: SchoolLife }) {
  const c = useColors();
  const meals = life.meals.filter((m) => m.date >= life.today);
  return (
    <View style={styles.section}>
      <SectionTitle>급식</SectionTitle>
      {meals.length === 0 ? (
        <Card style={styles.box}>
          <AppText muted>
            앞으로 일주일 급식 정보가 없어요. 방학이거나 아직 올라오지 않았어요.
          </AppText>
        </Card>
      ) : (
        meals.map((m) => (
          <Card key={`${m.date}-${m.meal}`} style={[styles.box, { gap: Space.sm }]}>
            <View style={styles.mealHead}>
              <AppText style={{ fontWeight: '800', flex: 1 }}>
                {whenLabel(m.date, life.today) === '오늘' ? '오늘 · ' : ''}
                {dayLabel(m.date)}
                {m.meal !== '중식' ? ` ${m.meal}` : ''}
              </AppText>
              {m.kcal ? (
                <AppText variant="caption" muted>
                  {m.kcal} kcal
                </AppText>
              ) : null}
            </View>
            {m.dishes.map((d, i) => (
              <View key={i}>
                <AppText>{d.name}</AppText>
                {d.allergy ? (
                  <AppText variant="caption" style={{ color: c.textSecondary }}>
                    알레르기: {allergyNames(d.allergy)}
                  </AppText>
                ) : null}
              </View>
            ))}
          </Card>
        ))
      )}
    </View>
  );
}

/* 학사일정 --------------------------------------------------------------- */

function EventSection({ life }: { life: SchoolLife }) {
  const c = useColors();
  const { prefs } = usePrefs();
  const chosen = prefs.classes?.[life.school.id];
  const events = upcomingEvents(life).slice(0, 20);
  return (
    <View style={styles.section}>
      <SectionTitle>학사일정{chosen ? ` · ${chosen.grade}학년` : ''}</SectionTitle>
      {events.length === 0 ? (
        <Card style={styles.box}>
          <AppText muted>다가오는 일정이 없어요.</AppText>
        </Card>
      ) : (
        <Card style={styles.box}>
          {events.map((e) => {
            const days = Math.round(
              (new Date(`${e.start}T00:00:00`).getTime() -
                new Date(`${life.today}T00:00:00`).getTime()) /
                86_400_000,
            );
            return (
              <View key={`${e.start}-${e.name}`} style={styles.event}>
                <View style={{ flex: 1 }}>
                  <AppText style={{ fontWeight: '700' }}>{e.name}</AppText>
                  <AppText variant="caption" muted>
                    {rangeLabel(e)}
                    {e.holiday ? ' · 쉬는 날' : ''}
                  </AppText>
                </View>
                <AppText variant="caption" style={{ color: c.primary, fontWeight: '800' }}>
                  {days > 0 ? dDay(days) : '진행 중'}
                </AppText>
              </View>
            );
          })}
        </Card>
      )}
    </View>
  );
}

/* 작은 부품 -------------------------------------------------------------- */

function Chip({
  label,
  on,
  onPress,
  a11y,
}: {
  label: string;
  on: boolean;
  onPress: () => void;
  a11y?: string;
}) {
  const c = useColors();
  const fs = useFontScale();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={a11y ?? label}
      accessibilityState={{ selected: on }}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: on ? c.text : c.surface,
          borderColor: on ? c.text : c.border,
          opacity: pressed ? 0.7 : 1,
        },
      ]}>
      <Text style={{ color: on ? c.background : c.text, fontSize: fs(16), fontWeight: '700' }}>
        {label}
      </Text>
    </Pressable>
  );
}

function LinkButton({ label, onPress }: { label: string; onPress: () => void }) {
  const c = useColors();
  const fs = useFontScale();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" hitSlop={12}>
      <Text style={{ color: c.primary, fontSize: fs(15), fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: {
    padding: Space.lg,
    gap: Space.xl,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  vacation: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.lg,
    padding: Space.lg,
    borderRadius: 18,
  },
  section: { gap: Space.sm },
  /** Card 에는 안쪽 여백이 없어서 여기서 준다 */
  box: { padding: Space.lg, gap: Space.md },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dayTabs: { flexDirection: 'row', gap: Space.sm, flexWrap: 'wrap' },
  chips: { flexDirection: 'row', gap: Space.sm, flexWrap: 'wrap' },
  chip: {
    minHeight: MinTouch - 8,
    minWidth: MinTouch - 8,
    paddingHorizontal: Space.lg,
    borderRadius: 999,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  period: { flexDirection: 'row', alignItems: 'center', gap: Space.md },
  periodNo: { width: 52 },
  mealHead: { flexDirection: 'row', alignItems: 'center', gap: Space.sm },
  event: { flexDirection: 'row', alignItems: 'center', gap: Space.md },
});
