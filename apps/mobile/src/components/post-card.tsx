import { Pressable, StyleSheet, View } from 'react-native';

import type { PostWithSchool } from '@/data';
import { formatShortDate } from '@/lib/date';
import { Space, useColors } from '@/theme';

import { AppText, Icon, Icons, NewBadge, Tag } from './ui';

/** 홈 목록의 글 한 줄 */
export function PostCard({
  post,
  isNew,
  read,
  showSchool,
  onPress,
}: {
  post: PostWithSchool;
  isNew: boolean;
  /** 이 기기에서 열어 본 글 */
  read: boolean;
  showSchool: boolean;
  onPress: () => void;
}) {
  const c = useColors();
  const date = formatShortDate(post.posted_at ?? post.first_seen_at);
  const files = post.attachments.length;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="link"
      accessibilityLabel={[
        read ? '읽음' : isNew ? '새 글, 안 읽음' : '안 읽음',
        showSchool ? post.school.name : '',
        post.category ?? '',
        post.title,
        date,
        files ? `첨부파일 ${files}개` : '',
      ]
        .filter(Boolean)
        .join(', ')}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: pressed ? c.surfaceMuted : c.surface, borderColor: c.border },
      ]}>
      {/* 안 읽은 글은 왼쪽에 색 띠 (색만으로 구분하지 않도록 제목 굵기도 함께 바꾼다) */}
      {!read && <View style={[styles.unreadBar, { backgroundColor: c.primary }]} />}
      <View style={styles.metaRow}>
        {isNew && !read && <NewBadge />}
        {showSchool && (
          <AppText variant="caption" style={{ color: c.primary, fontWeight: '700' }}>
            {post.school.name}
          </AppText>
        )}
        {post.category ? <Tag label={post.category} /> : null}
      </View>

      <AppText
        variant="title"
        muted={read}
        style={{ fontWeight: read ? '400' : '700' }}
        numberOfLines={3}>
        {post.title}
      </AppText>

      <View style={styles.footRow}>
        <AppText variant="caption" muted>
          {date}
        </AppText>
        {read && (
          <AppText variant="caption" muted>
            읽음
          </AppText>
        )}
        {files > 0 && (
          <View style={styles.files}>
            <Icon name={Icons.attach} size={18} color={c.textSecondary} />
            <AppText variant="caption" muted>
              첨부 {files}
            </AppText>
          </View>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Space.lg,
    gap: Space.sm,
    overflow: 'hidden',
  },
  unreadBar: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 5 },
  metaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: Space.sm },
  footRow: { flexDirection: 'row', alignItems: 'center', gap: Space.lg },
  files: { flexDirection: 'row', alignItems: 'center', gap: 2 },
});
