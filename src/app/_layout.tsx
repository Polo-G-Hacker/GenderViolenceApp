import {
  InstrumentSans_400Regular,
  InstrumentSans_500Medium,
} from '@expo-google-fonts/instrument-sans';
import {
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';

import { STACK_OPTIONS } from '@/constants/navigation';
import { AuthProvider, useAuth } from '@/providers/auth-provider';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const [fontsLoaded] = useFonts({
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    InstrumentSans_400Regular,
    InstrumentSans_500Medium,
  });

  // Keep the splash screen visible until the fonts are ready.
  if (!fontsLoaded) {
    return null;
  }

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AuthProvider>
        <RootNavigator />
      </AuthProvider>
    </ThemeProvider>
  );
}

/**
 * The gates: signed-out users only reach (auth), users reach (user), admins reach (admin),
 * and every signed-in person reaches (account).
 * When the session or the role changes, Expo Router moves to the right group by itself.
 */
function RootNavigator() {
  const { user, role, loading } = useAuth();

  // Hide the splash screen once fonts are loaded and we know who is signed in.
  useEffect(() => {
    if (!loading) SplashScreen.hideAsync();
  }, [loading]);

  if (loading) return null;

  const isAdmin = !!user && role === 'admin';

  return (
    <Stack screenOptions={STACK_OPTIONS}>
      <Stack.Protected guard={!user}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      <Stack.Protected guard={!!user && !isAdmin}>
        <Stack.Screen name="(user)" />
      </Stack.Protected>
      <Stack.Protected guard={isAdmin}>
        <Stack.Screen name="(admin)" />
      </Stack.Protected>
      {/* Shared pages (Edit profile, Help...): any signed-in person. Keep this one last. */}
      <Stack.Protected guard={!!user}>
        <Stack.Screen name="(account)" />
      </Stack.Protected>
    </Stack>
  );
}
