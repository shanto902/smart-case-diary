import { useFonts } from 'expo-font';
import {
  DefaultTheme,
  Stack,
  ThemeProvider,
  router,
  useSegments,
} from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import 'react-native-reanimated';
import { THEME } from '../src/constants/theme';
import { useAuthStore } from '../src/store/useAuthStore';
import { useCaseStore } from '../src/store/useCaseStore';
import { usePreferencesStore } from '../src/store/usePreferencesStore';

export { ErrorBoundary } from 'expo-router';

export const unstable_settings = {
  initialRouteName: '(tabs)',
};

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
  });
  const initializeCases = useCaseStore((s) => s.initialize);
  const triggerAutoSync = useCaseStore((s) => s.triggerAutoSync);
  const loadPreferences = usePreferencesStore((s) => s.loadPreferences);
  const { session, user, authChecked, isLocked, initAuth } = useAuthStore();
  const segments = useSegments();

  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    initAuth();
    loadPreferences();
  }, [initAuth, loadPreferences]);

  useEffect(() => {
    if (session && user?.id && !isLocked) {
      void initializeCases(user.id);
    }
  }, [session, user?.id, isLocked, initializeCases]);

  useEffect(() => {
    if (!session || isLocked) return;

    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void triggerAutoSync(true);
      }
    });

    const interval = setInterval(() => {
      void triggerAutoSync(true);
    }, 60_000);

    return () => {
      sub.remove();
      clearInterval(interval);
    };
  }, [session, isLocked, triggerAutoSync]);

  useEffect(() => {
    if (!loaded || !authChecked) return;

    const currentRoot = segments[0];
    if (!session) {
      if (currentRoot !== 'login') {
        router.replace('/login');
      }
    } else if (isLocked) {
      if (currentRoot !== 'unlock') {
        router.replace('/unlock');
      }
    } else if (currentRoot === 'login' || currentRoot === 'unlock') {
      router.replace('/(tabs)');
    }
  }, [loaded, authChecked, session, isLocked, segments]);

  useEffect(() => {
    if (loaded && authChecked) {
      SplashScreen.hideAsync();
    }
  }, [loaded, authChecked]);

  if (!loaded || !authChecked) {
    return null;
  }

  return (
    <ThemeProvider value={DefaultTheme}>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: THEME.primary },
          headerTintColor: '#FFFFFF',
          headerTitleStyle: { fontWeight: '700' },
        }}
      >
        <Stack.Screen name="login" options={{ headerShown: false }} />
        <Stack.Screen name="unlock" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="case/form"
          options={{ title: 'মামলার তথ্য ফর্ম' }}
        />
        <Stack.Screen
          name="case/[id]"
          options={{ title: 'মামলার বিস্তারিত' }}
        />
        <Stack.Screen
          name="public-diaries"
          options={{ title: 'পাবলিক ডায়েরি' }}
        />
        <Stack.Screen
          name="public-diary/[ownerId]"
          options={{ title: 'পাবলিক ডায়েরি' }}
        />
        <Stack.Screen
          name="public-case/[id]"
          options={{ title: 'পাবলিক মামলা' }}
        />
      </Stack>
    </ThemeProvider>
  );
}
