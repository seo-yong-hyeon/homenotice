import { router, Stack } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { PostCard } from '@/components/post-card';
import { SchoolLifeCard } from '@/components/school-life-card';
import { matchesQuery, SearchField } from '@/components/search-field';
import {
  AppText,
  Button,
  HeaderButton,
  Icon,
  Icons,
  LoadingView,
  StateView,
} from '@/components/ui';
import { repo, type PostWithSchool, type School } from '@/data';
import { loadHomeSnapshot, saveHomeSnapshot } from '@/data/cache';
import { appVersion } from '@/lib/config';
import { formatShortDate, isNewPost } from '@/lib/date';
import { useAppUpdate } from '@/lib/updates';
import { usePrefs } from '@/store/prefs';
import { useReadState } from '@/store/read';
import { MaxContentWidth, MinTouch, Space, useColors, useFontScale } from '@/theme';

type LoadState = 'loading' | 'ready' | 'error';

/** 홈: 구독 학교들의 가정통신문 (최신순) */
export default function Home() {
  const { prefs } = usePrefs();
  const { isRead, markAllRead } = useReadState();
  const update = useAppUpdate();
  const c = useColors();
  const [posts, setPosts] = useState<PostWithSchool[]>([]);
  const [schools, setSchools] = useState<School[]>([]);
  const [state, setState] = useState<LoadState>('loading');
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<string | null>(null); // 학교 하나만 보기
  const [query, setQuery] = useState(''); // 제목 검색
  /** 인터넷이 안 돼서 보관해 둔 목록을 보여 주는 중이면, 그 목록을 받은 시각 */
  const [offlineSince, setOfflineSince] = useState<string | null>(null);
  const schoolKey = prefs.schoolIds.join(',');

  const [version, setVersion] = useState(0); // 올리면 다시 불러온다

  useEffect(() => {
    let alive = true;
    const ids = schoolKey ? schoolKey.split(',') : [];
    (async () => {
      // 1) 보관해 둔 지난 목록이 있으면 먼저 보여 준다.
      const cached = await loadHomeSnapshot(schoolKey);
      if (alive && cached) {
        setPosts(cached.posts);
        setSchools(cached.schools);
        setState((s) => (s === 'loading' ? 'ready' : s));
      }
      // 2) 새 목록을 받아 바꾸고 보관한다.
      try {
        const [p, s] = await Promise.all([repo.listPosts(ids), repo.getSchools(ids)]);
        if (!alive) return;
        setPosts(p);
        setSchools(s);
        setState('ready');
        setOfflineSince(null);
        saveHomeSnapshot({ schoolKey, posts: p, schools: s });
      } catch {
        if (!alive) return;
        // 3) 못 받았으면: 보관한 목록이 있으면 그걸 보여 주며 안내, 없으면 오류 화면
        if (cached) {
          setOfflineSince(cached.savedAt);
          setState('ready');
        } else setState('error');
      } finally {
        if (alive) setRefreshing(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [schoolKey, version]);

  // 구독을 바꿔서 고른 학교가 없어졌으면 "전체" 로 본다.
  const activeFilter = filter && prefs.schoolIds.includes(filter) ? filter : null;

  const refresh = useCallback(() => {
    setRefreshing(true);
    setVersion((v) => v + 1);
  }, []);

  const retry = () => {
    setState('loading');
    setVersion((v) => v + 1);
  };

  const visible = useMemo(
    () =>
      posts.filter(
        (p) =>
          (!activeFilter || p.school_id === activeFilter) &&
          (!query.trim() || matchesQuery(`${p.title} ${p.category ?? ''}`, query)),
      ),
    [posts, activeFilter, query],
  );

  const header = (
    <Stack.Screen
      options={{
        // 학교가 하나면 머리줄에 학교 이름을 보여 준다(목록에는 학교 이름을 빼므로).
        title: schools.length === 1 ? schools[0].name : '가정통신문',
        headerRight: () => (
          <View style={{ flexDirection: 'row' }}>
            {Platform.OS === 'web' && (
              <HeaderButton label="새로고침" icon={Icons.refresh} onPress={refresh} />
            )}
            <HeaderButton
              label="설정"
              icon={Icons.settings}
              onPress={() => router.push('/settings')}
            />
          </View>
        ),
      }}
    />
  );

  if (!prefs.schoolIds.length) {
    return (
      <>
        {header}
        <StateView
          icon={Icons.school}
          title="고른 학교가 없어요"
          message="알림을 받을 학교를 골라 주세요."
          action={
            <Button
              label="학교 고르기"
              icon={Icons.add}
              onPress={() => router.push('/settings/schools')}
            />
          }
        />
      </>
    );
  }

  if (state === 'loading') {
    return (
      <>
        {header}
        <LoadingView label="통신문을 불러오는 중…" />
      </>
    );
  }

  if (state === 'error') {
    return (
      <>
        {header}
        <StateView
          icon={Icons.offline}
          title="통신문을 불러오지 못했어요"
          message="인터넷 연결을 확인한 뒤 다시 시도해 주세요."
          action={<Button label="다시 시도" icon={Icons.refresh} onPress={retry} />}
        />
      </>
    );
  }

  return (
    <>
      {header}
      <FlatList
        data={visible}
        keyExtractor={(p) => String(p.id)}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            tintColor={c.primary}
            colors={[c.primary]}
          />
        }
        ListHeaderComponent={
          <View style={{ gap: Space.md }}>
            {/* 학교생활 요약(급식·시간표·방학 D-day). 학교 하나만 보는 중이면 그 학교만. */}
            {(activeFilter ? schools.filter((s) => s.id === activeFilter) : schools).map((s) => (
              <SchoolLifeCard
                key={s.id}
                schoolId={s.id}
                schoolName={schools.length > 1 ? s.name : undefined}
              />
            ))}
            <SearchField
              value={query}
              onChangeText={setQuery}
              placeholder="제목으로 찾기 (예: 방과후)"
              label="통신문 제목으로 찾기"
            />
            {schools.length > 1 && (
              <SchoolFilter schools={schools} value={activeFilter} onChange={setFilter} />
            )}
            {update.pending ? <UpdateBanner onApply={update.apply} /> : null}
            {offlineSince ? <OfflineBanner since={offlineSince} onRetry={refresh} /> : null}
            {query.trim() ? (
              <AppText variant="caption" muted accessibilityLiveRegion="polite">
                “{query.trim()}” 찾은 결과 {visible.length}개
              </AppText>
            ) : (
              <UnreadSummary
                count={visible.filter((p) => !isRead(p.id, p.first_seen_at)).length}
                onMarkAll={() => markAllRead(visible.map((p) => p.id))}
              />
            )}
          </View>
        }
        ListFooterComponent={
          <AppText variant="caption" muted style={styles.version}>
            앱 {appVersion()}
          </AppText>
        }
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          query.trim() ? (
            <StateView
              icon={Icons.search}
              title="찾는 통신문이 없어요"
              message="다른 낱말로 찾아 보세요. 최근 통신문 안에서만 찾아요."
            />
          ) : (
            <StateView
              icon={Icons.inbox}
              title="아직 올라온 통신문이 없어요"
              message="새 통신문이 올라오면 알림으로 알려 드릴게요."
            />
          )
        }
        renderItem={({ item }) => (
          <PostCard
            post={item}
            isNew={isNewPost(item)}
            read={isRead(item.id, item.first_seen_at)}
            showSchool={schools.length > 1}
            onPress={() =>
              router.push({
                pathname: '/post/[id]',
                params: { id: String(item.id) },
              })
            }
          />
        )}
      />
    </>
  );
}

/** 새 버전(빠른 업데이트)을 받아 두었을 때 위쪽 안내 */
function UpdateBanner({ onApply }: { onApply: () => void }) {
  const c = useColors();
  return (
    <View
      style={[styles.banner, { backgroundColor: c.surfaceMuted, borderColor: c.border }]}
      accessibilityRole="alert">
      <Icon name={Icons.refresh} size={22} color={c.primary} />
      <View style={{ flex: 1 }}>
        <AppText variant="caption" style={{ fontWeight: '700' }}>
          새 버전을 받았어요
        </AppText>
        <AppText variant="caption" muted>
          누르면 앱이 잠깐 다시 시작돼요.
        </AppText>
      </View>
      <Pressable onPress={onApply} accessibilityRole="button" hitSlop={10}>
        <Text style={{ color: c.primary, fontWeight: '700', fontSize: 15 }}>지금 적용</Text>
      </Pressable>
    </View>
  );
}

/** 인터넷이 안 될 때 위쪽 안내 */
function OfflineBanner({ since, onRetry }: { since: string; onRetry: () => void }) {
  const c = useColors();
  const time = new Date(since);
  const hh = String(time.getHours()).padStart(2, '0');
  const mm = String(time.getMinutes()).padStart(2, '0');
  return (
    <View
      style={[styles.banner, { backgroundColor: c.surfaceMuted, borderColor: c.border }]}
      accessibilityRole="alert">
      <Icon name={Icons.offline} size={22} color={c.textSecondary} />
      <View style={{ flex: 1 }}>
        <AppText variant="caption" style={{ fontWeight: '700' }}>
          인터넷에 연결되지 않았어요
        </AppText>
        <AppText variant="caption" muted>
          {formatShortDate(since)} {hh}:{mm}에 받은 목록이에요.
        </AppText>
      </View>
      <Pressable onPress={onRetry} accessibilityRole="button" hitSlop={10}>
        <Text style={{ color: c.primary, fontWeight: '700', fontSize: 15 }}>다시 시도</Text>
      </Pressable>
    </View>
  );
}

/** "안 읽은 통신문 3개 · 모두 읽음" 줄 */
function UnreadSummary({ count, onMarkAll }: { count: number; onMarkAll: () => void }) {
  const c = useColors();
  const fs = useFontScale();
  if (count === 0) {
    return (
      <AppText variant="caption" muted accessibilityLiveRegion="polite">
        모두 읽었어요
      </AppText>
    );
  }
  return (
    <View style={styles.summary}>
      <AppText variant="caption" style={{ fontWeight: '700' }} accessibilityLiveRegion="polite">
        안 읽은 통신문 {count}개
      </AppText>
      <Pressable
        onPress={onMarkAll}
        accessibilityRole="button"
        hitSlop={12}
        style={({ pressed }) => ({
          opacity: pressed ? 0.6 : 1,
          paddingVertical: Space.xs,
        })}>
        <Text style={{ color: c.primary, fontSize: fs(15), fontWeight: '700' }}>
          모두 읽음으로 표시
        </Text>
      </Pressable>
    </View>
  );
}

/** 학교가 여러 개일 때 위쪽에 보이는 "전체 / 학교별" 고르기 */
function SchoolFilter({
  schools,
  value,
  onChange,
}: {
  schools: School[];
  value: string | null;
  onChange: (id: string | null) => void;
}) {
  const c = useColors();
  const fs = useFontScale();
  const items: { id: string | null; label: string }[] = [
    { id: null, label: '전체' },
    ...schools.map((s) => ({ id: s.id, label: s.name })),
  ];
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.filterRow}>
      {items.map((it) => {
        const on = it.id === value;
        return (
          <Pressable
            key={it.id ?? 'all'}
            onPress={() => onChange(it.id)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            style={[
              styles.chip,
              {
                backgroundColor: on ? c.text : c.surface,
                borderColor: on ? c.text : c.border,
              },
            ]}>
            <Text
              style={[styles.chipText, { color: on ? c.background : c.text, fontSize: fs(16) }]}>
              {it.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  version: { textAlign: 'center', paddingVertical: Space.lg },
  list: {
    padding: Space.lg,
    gap: Space.md,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    flexGrow: 1,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    padding: Space.md,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  filterRow: { gap: Space.sm, paddingBottom: Space.xs },
  chip: {
    minHeight: MinTouch - 8,
    paddingHorizontal: Space.lg,
    borderRadius: 999,
    borderWidth: 1.5,
    justifyContent: 'center',
  },
  chipText: { fontSize: 16, fontWeight: '700' },
});
