import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type TextProps,
  type ViewStyle,
} from 'react-native';

import { FontSize, MinTouch, Space, useColors, useFontScale, useTagTone } from '@/theme';

/* 글자 ------------------------------------------------------------------ */

type Variant = 'display' | 'heading' | 'title' | 'body' | 'caption';

const VARIANT_STYLE = {
  display: { fontSize: FontSize.display, lineHeight: 40, fontWeight: '800' },
  heading: { fontSize: FontSize.heading, lineHeight: 34, fontWeight: '700' },
  title: { fontSize: FontSize.title, lineHeight: 28, fontWeight: '700' },
  body: { fontSize: FontSize.body, lineHeight: 27, fontWeight: '400' },
  caption: { fontSize: FontSize.caption, lineHeight: 21, fontWeight: '500' },
} as const;

export function AppText({
  variant = 'body',
  muted,
  style,
  ...rest
}: TextProps & { variant?: Variant; muted?: boolean }) {
  const c = useColors();
  const fs = useFontScale();
  const v = VARIANT_STYLE[variant];
  return (
    <Text
      // iOS: 한국어를 단어 단위로 줄바꿈 (웹은 src/global.css)
      lineBreakStrategyIOS="hangul-word"
      {...rest}
      style={[
        v,
        {
          fontSize: fs(v.fontSize),
          lineHeight: fs(v.lineHeight),
          color: muted ? c.textSecondary : c.text,
        },
        style,
      ]}
    />
  );
}

/* 아이콘 ---------------------------------------------------------------- */

type IconName = Exclude<SymbolViewProps['name'], string>;

/** iOS 는 SF Symbols, 안드로이드·웹은 Material Symbols */
export function Icon({
  name,
  size = 24,
  color,
}: {
  name: IconName;
  size?: number;
  color?: string;
}) {
  const c = useColors();
  return <SymbolView name={name} size={size} tintColor={color ?? c.text} />;
}

export const Icons = {
  settings: { ios: 'gearshape', android: 'settings', web: 'settings' },
  refresh: { ios: 'arrow.clockwise', android: 'refresh', web: 'refresh' },
  attach: { ios: 'paperclip', android: 'attach_file', web: 'attach_file' },
  external: { ios: 'arrow.up.right.square', android: 'open_in_new', web: 'open_in_new' },
  checked: { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' },
  unchecked: { ios: 'circle', android: 'radio_button_unchecked', web: 'radio_button_unchecked' },
  school: { ios: 'graduationcap', android: 'school', web: 'school' },
  search: { ios: 'magnifyingglass', android: 'search', web: 'search' },
  bell: { ios: 'bell', android: 'notifications', web: 'notifications' },
  chevron: { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' },
  doc: { ios: 'doc.text', android: 'description', web: 'description' },
  close: { ios: 'xmark', android: 'close', web: 'close' },
  parent: {
    ios: 'figure.2.and.child.holdinghands',
    android: 'family_restroom',
    web: 'family_restroom',
  },
  student: { ios: 'backpack', android: 'backpack', web: 'backpack' },
  info: { ios: 'info.circle', android: 'info', web: 'info' },
  lock: { ios: 'lock', android: 'lock', web: 'lock' },
  inbox: { ios: 'tray', android: 'inbox', web: 'inbox' },
  offline: { ios: 'wifi.slash', android: 'wifi_off', web: 'wifi_off' },
  add: { ios: 'plus', android: 'add', web: 'add' },
  share: { ios: 'square.and.arrow.up', android: 'share', web: 'share' },
  meal: { ios: 'fork.knife', android: 'restaurant', web: 'restaurant' },
  calendar: { ios: 'calendar', android: 'calendar_month', web: 'calendar_month' },
  clock: { ios: 'clock', android: 'schedule', web: 'schedule' },
  vacation: { ios: 'sun.max', android: 'beach_access', web: 'beach_access' },
  exam: { ios: 'pencil.and.outline', android: 'edit_note', web: 'edit_note' },
} satisfies Record<string, IconName>;

/* 버튼 ------------------------------------------------------------------ */

type ButtonProps = Omit<PressableProps, 'style' | 'children'> & {
  label: string;
  kind?: 'primary' | 'secondary' | 'ghost';
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
};

export function Button({ label, kind = 'primary', icon, style, disabled, ...rest }: ButtonProps) {
  const c = useColors();
  const fs = useFontScale();
  const bg = kind === 'primary' ? c.primary : kind === 'secondary' ? c.primarySoft : 'transparent';
  const fg = kind === 'primary' ? c.primaryText : c.primary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      {...rest}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 },
        kind === 'ghost' && { borderWidth: 1.5, borderColor: c.border },
        style,
      ]}>
      {icon && <Icon name={icon} size={22} color={fg} />}
      <Text
        lineBreakStrategyIOS="hangul-word"
        style={[styles.buttonLabel, { color: fg, fontSize: fs(FontSize.body) }]}>
        {label}
      </Text>
    </Pressable>
  );
}

/** 머리줄(헤더)의 작은 아이콘+글자 버튼 */
export function HeaderButton({
  label,
  icon,
  onPress,
}: {
  label: string;
  icon: IconName;
  onPress: () => void;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [styles.headerButton, { opacity: pressed ? 0.6 : 1 }]}>
      <Icon name={icon} size={22} color={c.primary} />
      <Text style={[styles.headerButtonLabel, { color: c.primary }]}>{label}</Text>
    </Pressable>
  );
}

/* 꼬리표 ---------------------------------------------------------------- */

export function Tag({ label }: { label: string }) {
  const tone = useTagTone(label);
  const fs = useFontScale();
  return (
    <View style={[styles.tag, { backgroundColor: tone.bg }]}>
      <Text style={[styles.tagText, { color: tone.fg, fontSize: fs(14), lineHeight: fs(20) }]}>
        {label}
      </Text>
    </View>
  );
}

export function NewBadge() {
  const c = useColors();
  const fs = useFontScale();
  return (
    <View
      style={[styles.tag, { backgroundColor: c.newBadge }]}
      accessible
      accessibilityLabel="새 글">
      <Text
        style={[styles.tagText, { color: c.newBadgeText, fontSize: fs(14), lineHeight: fs(20) }]}>
        새 글
      </Text>
    </View>
  );
}

/* 카드·구역 --------------------------------------------------------------- */

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  return (
    <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }, style]}>
      {children}
    </View>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <AppText variant="caption" muted style={styles.sectionTitle} accessibilityRole="header">
      {children}
    </AppText>
  );
}

/* 로딩·빈 화면·오류 --------------------------------------------------------- */

export function LoadingView({ label = '불러오는 중…' }: { label?: string }) {
  const c = useColors();
  return (
    <View style={styles.center} accessibilityLiveRegion="polite">
      <ActivityIndicator size="large" color={c.primary} />
      <AppText muted style={{ marginTop: Space.md }}>
        {label}
      </AppText>
    </View>
  );
}

export function StateView({
  icon,
  title,
  message,
  action,
}: {
  icon: IconName;
  title: string;
  message?: string;
  action?: ReactNode;
}) {
  const c = useColors();
  return (
    <View style={styles.center}>
      <View style={[styles.stateIcon, { backgroundColor: c.surfaceMuted }]}>
        <Icon name={icon} size={36} color={c.textSecondary} />
      </View>
      <AppText variant="title" style={styles.centerText}>
        {title}
      </AppText>
      {message ? (
        <AppText muted style={[styles.centerText, { marginTop: Space.sm }]}>
          {message}
        </AppText>
      ) : null}
      {action ? <View style={{ marginTop: Space.xl, alignSelf: 'stretch' }}>{action}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: MinTouch,
    borderRadius: 14,
    paddingHorizontal: Space.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Space.sm,
  },
  buttonLabel: { fontSize: FontSize.body, fontWeight: '700' },
  headerButton: {
    minHeight: 44,
    paddingHorizontal: Space.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.xs,
  },
  headerButtonLabel: { fontSize: 16, fontWeight: '600' },
  tag: {
    paddingHorizontal: Space.sm,
    paddingVertical: 3,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  tagText: { fontSize: 14, fontWeight: '700', lineHeight: 20 },
  card: {
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  sectionTitle: {
    marginTop: Space.xl,
    marginBottom: Space.sm,
    marginHorizontal: Space.xs,
    fontWeight: '700',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Space.xxl,
  },
  centerText: { textAlign: 'center' },
  stateIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Space.lg,
  },
});
