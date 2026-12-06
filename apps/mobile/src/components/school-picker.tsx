import { useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { repo, type School } from '@/data';
import { FontSize, MaxContentWidth, MinTouch, Space, useColors, useFontScale } from '@/theme';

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
  const fs = useFontScale();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<School[] | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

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
      <View style={[styles.searchBox, { backgroundColor: c.surface, borderColor: c.border }]}>
        <Icon name={Icons.search} size={24} color={c.textSecondary} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="학교 이름으로 찾기 (예: 세연중)"
          placeholderTextColor={c.textSecondary}
          accessibilityLabel="학교 이름으로 찾기"
          autoCorrect={false}
          returnKeyType="search"
          style={[styles.searchInput, { color: c.text, fontSize: fs(FontSize.body) }]}
        />
        {query ? (
          <Pressable
            onPress={() => setQuery('')}
            accessibilityRole="button"
            accessibilityLabel="검색어 지우기"
            hitSlop={10}>
            <Icon name={Icons.close} size={22} color={c.textSecondary} />
          </Pressable>
        ) : null}
      </View>

      {error ? (
        <StateView
          icon={Icons.offline}
          title="학교 목록을 불러오지 못했어요"
          message="인터넷 연결을 확인한 뒤 다시 시도해 주세요."
          action={<Button label="다시 시도" kind="secondary" onPress={() => setAttempt((n) => n + 1)} />}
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
            <SchoolRow school={item} checked={selected.includes(item.id)} onPress={() => onToggle(item.id)} />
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

function SchoolRow({ school, checked, onPress }: { school: School; checked: boolean; onPress: () => void }) {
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
  wrap: { flex: 1, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
    marginHorizontal: Space.lg,
    marginTop: Space.md,
    paddingHorizontal: Space.lg,
    minHeight: MinTouch + 4,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  searchInput: { flex: 1, fontSize: FontSize.body, paddingVertical: Space.md },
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
