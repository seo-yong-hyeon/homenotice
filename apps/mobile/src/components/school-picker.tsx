import { useEffect, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { repo, type School } from '@/data';
import { MaxContentWidth, MinTouch, Space, useColors, useFontScale } from '@/theme';

import { SearchField } from './search-field';
import { AppText, Button, Icon, Icons, LoadingView, StateView } from './ui';

/**
 * 학교 검색 + 여러 개 고르기. 첫 실행과 설정 화면에서 함께 쓴다.
 * 고른 상태(selected)는 부모가 가진다.
 */
export function SchoolPicker({
  selected,
  onToggle,
  footer,
}: {
  selected: string[];
  onToggle: (id: string) => void;
  footer?: React.ReactNode;
}) {
  const c = useColors();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<School[] | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [picked, setPicked] = useState<School[]>([]);
  const selectedKey = selected.join(',');

  // 고른 학교 이름 (검색어로 목록이 좁혀져도 위쪽에 계속 보이게)
  useEffect(() => {
    let alive = true;
    const ids = selectedKey ? selectedKey.split(',') : [];
    repo
      .getSchools(ids)
      .then(
        (list) =>
          alive && setPicked(ids.map((id) => list.find((s) => s.id === id)!).filter(Boolean)),
      )
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [selectedKey]);

  // 글자를 칠 때마다 바로 찾지 않고 잠깐(0.25초) 멈추면 찾는다.
  useEffect(() => {
    let alive = true;
    const t = setTimeout(() => {
      setError(false);
      repo
        .searchSchools(query)
        .then((list) => alive && setResults(list))
        .catch(() => alive && setError(true));
    }, 250);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [query, attempt]);

  return (
    <View style={styles.wrap}>
      <SearchField
        value={query}
        onChangeText={setQuery}
        placeholder="학교 이름으로 찾기 (예: 세연중)"
        label="학교 이름으로 찾기"
        style={styles.search}
      />
      {picked.length ? <PickedRow schools={picked} onRemove={onToggle} /> : null}

      {error ? (
        <StateView
          icon={Icons.offline}
          title="학교 목록을 불러오지 못했어요"
          message="인터넷 연결을 확인한 뒤 다시 시도해 주세요."
          action={
            <Button label="다시 시도" kind="secondary" onPress={() => setAttempt((n) => n + 1)} />
          }
        />
      ) : results === null ? (
        <LoadingView />
      ) : (
        <FlatList
          data={results}
          keyExtractor={(s) => s.id}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <StateView
              icon={Icons.school}
              title="찾는 학교가 없어요"
              message={'아직 등록되지 않은 학교일 수 있어요.\n학교 이름을 줄여서 다시 찾아 보세요.'}
            />
          }
          renderItem={({ item }) => (
            <SchoolRow
              school={item}
              checked={selected.includes(item.id)}
              onPress={() => onToggle(item.id)}
            />
          )}
          ListFooterComponent={footer ? <View style={{ height: 120 }} /> : undefined}
        />
      )}
      {footer ? (
        <View style={[styles.footer, { backgroundColor: c.background, borderColor: c.border }]}>
          {footer}
        </View>
      ) : null}
    </View>
  );
}

/** 고른 학교 꼬리표 줄. 누르면 뺀다. */
function PickedRow({ schools, onRemove }: { schools: School[]; onRemove: (id: string) => void }) {
  const c = useColors();
  const fs = useFontScale();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={{ flexGrow: 0 }}
      contentContainerStyle={styles.pickedRow}
      accessibilityLabel={`고른 학교 ${schools.length}개`}>
      {schools.map((s) => (
        <Pressable
          key={s.id}
          onPress={() => onRemove(s.id)}
          accessibilityRole="button"
          accessibilityLabel={`${s.name} 빼기`}
          style={({ pressed }) => [
            styles.pickedChip,
            { backgroundColor: c.primary, opacity: pressed ? 0.8 : 1 },
          ]}>
          <Text style={{ color: c.primaryText, fontWeight: '700', fontSize: fs(16) }}>
            {s.name}
          </Text>
          <Icon name={Icons.close} size={18} color={c.primaryText} />
        </Pressable>
      ))}
    </ScrollView>
  );
}

function SchoolRow({
  school,
  checked,
  onPress,
}: {
  school: School;
  checked: boolean;
  onPress: () => void;
}) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={`${school.name}, ${school.region ?? ''}`}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: checked ? c.primarySoft : c.surface,
          borderColor: checked ? c.primary : c.border,
          opacity: pressed ? 0.85 : 1,
        },
      ]}>
      <View style={{ flex: 1 }}>
        <AppText variant="title">{school.name}</AppText>
        <AppText variant="caption" muted>
          {[school.region, school.level].filter(Boolean).join(' · ')}
        </AppText>
      </View>
      <Icon
        name={checked ? Icons.checked : Icons.unchecked}
        size={30}
        color={checked ? c.primary : c.textSecondary}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  search: { marginHorizontal: Space.lg, marginTop: Space.md },
  pickedRow: { gap: Space.sm, paddingHorizontal: Space.lg, paddingTop: Space.md },
  pickedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.xs,
    minHeight: MinTouch - 8,
    paddingLeft: Space.lg,
    paddingRight: Space.md,
    borderRadius: 999,
  },
  list: { padding: Space.lg, gap: Space.sm, flexGrow: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    paddingHorizontal: Space.lg,
    paddingVertical: Space.md,
    minHeight: 72,
    borderRadius: 16,
    borderWidth: 1.5,
  },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: Space.lg,
    paddingBottom: Space.xl,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: Space.sm,
  },
});
