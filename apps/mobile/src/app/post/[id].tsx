import * as WebBrowser from 'expo-web-browser';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';

import {
  AppText,
  Button,
  Card,
  Icon,
  Icons,
  LoadingView,
  NewBadge,
  SectionTitle,
  StateView,
  Tag,
} from '@/components/ui';
import { repo, type Attachment, type PostWithSchool } from '@/data';
import { formatLongDate, isNewPost } from '@/lib/date';
import { fileKind } from '@/lib/file-kind';
import { useReadState } from '@/store/read';
import { MaxContentWidth, MinTouch, Space, useColors } from '@/theme';

/** 앱 안 브라우저로 열기 (웹 미리보기에서는 새 탭) */
async function openInApp(url: string) {
  try {
    await WebBrowser.openBrowserAsync(url, {
      presentationStyle: WebBrowser.WebBrowserPresentationStyle.AUTOMATIC,
    });
  } catch {
    const msg = '페이지를 열지 못했어요. 잠시 뒤 다시 시도해 주세요.';
    if (Platform.OS === 'web') window.alert(msg);
    else Alert.alert('열 수 없어요', msg);
  }
}

function notify(title: string, msg: string) {
  if (Platform.OS === 'web') window.alert(msg);
  else Alert.alert(title, msg);
}

/**
 * 가족에게 보내기: 휴대폰의 공유 창(카카오톡, 문자 등)으로 제목과 원문 주소를 보낸다.
 * 웹 미리보기에서 공유 창이 없으면 주소를 복사한다.
 */
async function sharePost(post: PostWithSchool) {
  const message = `[${post.school.name}] ${post.title}
${post.url}`;
  if (Platform.OS === 'web' && typeof navigator.share !== 'function') {
    try {
      await navigator.clipboard.writeText(message);
      notify('복사했어요', '제목과 주소를 복사했어요. 원하는 곳에 붙여 넣으세요.');
    } catch {
      notify('보낼 수 없어요', '이 브라우저에서는 공유할 수 없어요.');
    }
    return;
  }
  try {
    await Share.share({ message, url: post.url, title: post.title });
  } catch {
    // 사용자가 공유 창을 닫은 경우 등 — 따로 알리지 않는다
  }
}

/**
 * 운영자가 직접 쓴 학교 공지인가: 주소가 컴알림 웹의 /n/글번호 (apps/web 의 lib/notice.js)
 * 공지는 첨부파일이 없고, 내용은 그 웹 페이지에서 보여 준다.
 */
function isSchoolNotice(url: string) {
  return /\/n\/\d+\/?$/.test(url);
}

/** 상세: 제목, 작성일, 첨부파일, 홈페이지 원문 보기 (공지면 공지 내용 보기) */
export default function PostDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useColors();
  const [post, setPost] = useState<PostWithSchool | null | undefined>(undefined);
  const [error, setError] = useState(false);
  const { markRead } = useReadState();

  // 열어 본 글은 읽음으로 (기기 안에만 저장)
  useEffect(() => {
    if (post) markRead(post.id);
  }, [post, markRead]);

  useEffect(() => {
    let alive = true;
    repo
      .getPost(Number(id))
      .then((p) => alive && setPost(p))
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, [id]);

  if (error) {
    return (
      <StateView
        icon={Icons.offline}
        title="통신문을 불러오지 못했어요"
        message="인터넷 연결을 확인한 뒤 다시 열어 주세요."
      />
    );
  }
  if (post === undefined) return <LoadingView />;
  if (post === null) {
    return (
      <StateView
        icon={Icons.doc}
        title="통신문을 찾을 수 없어요"
        message="학교 홈페이지에서 지워졌거나 옮겨진 글일 수 있어요."
      />
    );
  }

  const notice = isSchoolNotice(post.url);
  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.metaRow}>
        {isNewPost(post) && <NewBadge />}
        <AppText variant="caption" style={{ color: c.primary, fontWeight: '700' }}>
          {post.school.name}
        </AppText>
        {post.category ? <Tag label={post.category} /> : null}
      </View>

      <AppText variant="heading" accessibilityRole="header" style={{ marginTop: Space.sm }}>
        {post.title}
      </AppText>
      <AppText muted style={{ marginTop: Space.sm }}>
        {formatLongDate(post.posted_at ?? post.first_seen_at)}
      </AppText>

      {notice ? (
        <AppText muted style={{ marginTop: Space.lg, marginHorizontal: Space.xs }}>
          학교에서 컴알림으로 보낸 공지예요. 아래 “공지 내용 보기”를 눌러 내용을 확인하세요.
        </AppText>
      ) : (
        <SectionTitle>
          첨부파일 {post.attachments.length ? `${post.attachments.length}개` : ''}
        </SectionTitle>
      )}
      {notice ? null : post.attachments.length ? (
        <Card>
          {post.attachments.map((a, i) => (
            <AttachmentRow key={a.url} file={a} last={i === post.attachments.length - 1} />
          ))}
        </Card>
      ) : (
        <AppText muted style={{ marginHorizontal: Space.xs }}>
          첨부파일이 없어요. 내용은 홈페이지 원문에서 볼 수 있어요.
        </AppText>
      )}
      {post.attachments.some((a) => fileKind(a.name)?.isHwp) ? (
        <View style={[styles.tip, { backgroundColor: c.surfaceMuted }]}>
          <Icon name={Icons.info} size={20} color={c.textSecondary} />
          <AppText variant="caption" muted style={{ flex: 1 }}>
            한글 문서(.hwp)가 열리지 않으면 앱 장터에서 무료 앱 “한컴오피스 Viewer”를 설치해 보세요.
          </AppText>
        </View>
      ) : null}

      <View style={{ marginTop: Space.xxl, gap: Space.sm }}>
        <Button
          label={notice ? '공지 내용 보기' : '홈페이지 원문 보기'}
          icon={Icons.external}
          onPress={() => openInApp(post.url)}
        />
        <AppText variant="caption" muted style={{ textAlign: 'center' }}>
          {notice ? '공지 내용이 앱 안에서 열려요.' : '학교 홈페이지가 앱 안에서 열려요.'}
        </AppText>
        <Button
          label="가족에게 보내기"
          kind="secondary"
          icon={Icons.share}
          style={{ marginTop: Space.md }}
          onPress={() => sharePost(post)}
          accessibilityHint="카카오톡이나 문자로 제목과 홈페이지 주소를 보냅니다"
        />
      </View>
    </ScrollView>
  );
}

function AttachmentRow({ file, last }: { file: Attachment; last: boolean }) {
  const c = useColors();
  const kind = fileKind(file.name);
  return (
    <Pressable
      onPress={() => openInApp(file.url)}
      accessibilityRole="link"
      accessibilityLabel={`첨부파일 ${file.name}${kind ? `, ${kind.label}` : ''} 열기`}
      style={({ pressed }) => [
        styles.fileRow,
        { backgroundColor: pressed ? c.surfaceMuted : 'transparent' },
        !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border },
      ]}>
      <Icon name={Icons.doc} size={26} color={c.primary} />
      <View style={{ flex: 1 }}>
        <AppText numberOfLines={2}>{file.name}</AppText>
        {kind ? (
          <AppText variant="caption" muted>
            {kind.label}
          </AppText>
        ) : null}
      </View>
      <AppText variant="caption" style={{ color: c.primary, fontWeight: '700' }}>
        열기
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Space.xl,
    paddingBottom: Space.xxl * 2,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: Space.sm },
  tip: {
    flexDirection: 'row',
    gap: Space.sm,
    padding: Space.md,
    borderRadius: 12,
    marginTop: Space.md,
  },
  fileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.md,
    paddingHorizontal: Space.lg,
    paddingVertical: Space.md,
    minHeight: MinTouch + 8,
  },
});
