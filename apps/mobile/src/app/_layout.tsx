import '@/global.css';

import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, type ReactNode } from 'react';

import { PushStatusContext, useNotificationTapRouting, usePushSync } from '@/lib/use-push-sync';
import { PrefsProvider, usePrefs } from '@/store/prefs';
import { ReadProvider } from '@/store/read';
import { FontSize, useAppColorScheme, useColors } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

/** 알림이나 주소로 상세 화면이 바로 열려도 "뒤로" 를 누르면 홈으로 가게 한다. */
export const unstable_settings = { initialRouteName: 'index' };

export default function RootLayout() {
  return (
    <PrefsProvider>
      <ReadProvider>
        <Shell>
          <Navigator />
        </Shell>
      </ReadProvider>
    </PrefsProvider>
  );
}

/** 저장된 설정을 다 읽을 때까지 시작 화면을 유지하고, 알림 등록을 맡는다. */
function Shell({ children }: { children: ReactNode }) {
  const { loaded } = usePrefs();
  const push = usePushSync();
  useNotificationTapRouting();

  useEffect(() => {
    if (loaded) SplashScreen.hideAsync().catch(() => {});
  }, [loaded]);

  if (!loaded) return null;
  return <PushStatusContext.Provider value={push}>{children}</PushStatusContext.Provider>;
}

function Navigator() {
  const { prefs } = usePrefs();
  const scheme = useAppColorScheme();
  const c = useColors();
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const theme = {
    ...base,
    colors: {
      ...base.colors,
      background: c.background,
      card: c.surface,
      text: c.text,
      primary: c.primary,
      border: c.border,
    },
  };

  return (
    <ThemeProvider value={theme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerBackTitle: '뒤로',
          headerTitleStyle: { fontSize: FontSize.title, fontWeight: '700' },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: c.background },
        }}>
        {/* 첫 설정을 마치면 첫 실행 화면은 사라지고 홈으로 간다(되돌아가기 없음). */}
        <Stack.Protected guard={prefs.onboarded}>
          <Stack.Screen name="index" options={{ title: '가정통신문' }} />
          <Stack.Screen name="post/[id]" options={{ title: '통신문' }} />
          <Stack.Screen name="school/[id]" options={{ title: '학교생활' }} />
          <Stack.Screen name="settings/index" options={{ title: '설정' }} />
          <Stack.Screen name="settings/schools" options={{ title: '구독 학교 관리' }} />
        </Stack.Protected>
        <Stack.Protected guard={!prefs.onboarded}>
          <Stack.Screen name="onboarding/index" options={{ headerShown: false }} />
          <Stack.Screen name="onboarding/schools" options={{ title: '학교 고르기' }} />
          <Stack.Screen name="onboarding/notify" options={{ title: '알림' }} />
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
  );
}
