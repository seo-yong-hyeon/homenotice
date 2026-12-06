import { Pressable, StyleSheet, View } from 'react-native';

import type { PostWithSchool } from '@/data';
import { formatShortDate } from '@/lib/date';
import { Space, useColors } from '@/theme';

import { AppText, Icon, Icons, NewBadge, Tag } from './ui';

/** 홈 목록의 글 한 줄 */
export function PostCard({
  post,
  isNew,
  showSchool,
  onPress,
}: {
  post: PostWithSchool;
  isNew: boolean;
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
        isNew ? '새 글' : '',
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
      <View style={styles.metaRow}>
        {isNew && <NewBadge />}
        {showSchool && (
          <AppText variant="caption" style={{ color: c.primary, fontWeight: '700' }}>
            {post.school.name}
          </AppText>
        )}
        {post.category ? <Tag label={post.category} /> : null}
      </View>

      <AppText variant="title" style={styles.title} numberOfLines={3}>
        {post.title}
      </AppText>

      <View style={styles.footRow}>
        <AppText variant="caption" muted>
          {date}
        </AppText>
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
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: Space.sm },
  title: { fontWeight: '600' },
  footRow: { flexDirection: 'row', alignItems: 'center', gap: Space.lg },
  files: { flexDirection: 'row', alignItems: 'center', gap: 2 },
});
