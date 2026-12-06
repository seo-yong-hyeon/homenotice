import {
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { FontSize, MinTouch, Space, useColors, useFontScale } from '@/theme';

import { Icon, Icons } from './ui';

/** 돋보기 + 입력칸 + 지우기(×) 버튼 */
export function SearchField({
  value,
  onChangeText,
  placeholder,
  label,
  style,
}: {
  value: string;
  onChangeText: (v: string) => void;
  placeholder: string;
  /** 화면 읽기 프로그램이 읽어 줄 이름 */
  label: string;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const fs = useFontScale();
  return (
    <View style={[styles.box, { backgroundColor: c.surface, borderColor: c.border }, style]}>
      <Icon name={Icons.search} size={24} color={c.textSecondary} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={c.textSecondary}
        accessibilityLabel={label}
        autoCorrect={false}
        returnKeyType="search"
        style={[styles.input, { color: c.text, fontSize: fs(FontSize.body) }]}
      />
      {value ? (
        <Pressable
          onPress={() => onChangeText('')}
          accessibilityRole="button"
          accessibilityLabel="검색어 지우기"
          hitSlop={10}>
          <Icon name={Icons.close} size={22} color={c.textSecondary} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** 띄어쓰기·대소문자를 무시하고 포함 여부 비교 (예: "방과 후" ↔ "방과후") */
export function matchesQuery(text: string, query: string): boolean {
  const norm = (s: string) => s.replace(/\s+/g, '').toLowerCase();
  return norm(text).includes(norm(query));
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space.sm,
    paddingHorizontal: Space.lg,
    minHeight: MinTouch + 4,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  input: { flex: 1, paddingVertical: Space.md },
});
