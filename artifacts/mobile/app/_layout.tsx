import React, { useEffect } from 'react';
import { Platform } from 'react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from '@expo-google-fonts/inter';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
// import * as Notifications from 'expo-notifications';
import { AppProvider } from '@/context/AppContext';
import { AuthProvider } from '@/context/AuthContext';

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient();

// Make sure scheduled medicine reminders actually show up (banner + sound)
// even while the app is open in the foreground.
// Notifications.setNotificationHandler({
//   handleNotification: async () => ({
//     shouldShowBanner: true,
//     shouldShowList: true,
//     shouldPlaySound: true,
//     shouldSetBadge: false,
//   }),
// });

// Android requires an explicit notification channel or scheduled reminders
// can be silently dropped / shown without sound.
// if (Platform.OS !== "web") {
//   try {
//     Notifications.setNotificationHandler({
//       handleNotification: async () => ({
//         shouldShowBanner: true,
//         shouldShowList: true,
//         shouldPlaySound: true,
//         shouldSetBadge: false,
//       }),
//     });

//     if (Platform.OS === "android") {
//       void Notifications.setNotificationChannelAsync(
//         "medicine-reminders",
//         {
//           name: "Medicine Reminders",
//           importance: Notifications.AndroidImportance.HIGH,
//           sound: "default",
//           vibrationPattern: [0, 250, 250, 250],
//         }
//       );
//     }
//   } catch (e) {
//     console.log("Notifications unavailable in Expo Go");
//   }
// }
function RootLayoutNav() {
  return (
    <Stack>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="medicine/[name]" options={{ headerShown: false }} />
      <Stack.Screen name="disease" options={{ headerShown: false }} />
      <Stack.Screen name="interaction" options={{ headerShown: false }} />
      <Stack.Screen name="cabinet" options={{ headerShown: false }} />
      <Stack.Screen name="emergency-card" options={{ headerShown: false }} />
      <Stack.Screen name="chat" options={{ headerShown: false }} />
      <Stack.Screen name="tracker" options={{ headerShown: false }} />
      <Stack.Screen name="kids-dose" options={{ headerShown: false }} />
      <Stack.Screen name="nearby" options={{ headerShown: false }} />
      <Stack.Screen name="reminders" options={{ headerShown: false }} />
      <Stack.Screen name="pulse" options={{ headerShown: false }} />
      <Stack.Screen name="allergy" options={{ headerShown: false }} />
      <Stack.Screen name="login" options={{ headerShown: false, presentation: 'modal' }} />
      <Stack.Screen name="signup" options={{ headerShown: false, presentation: 'modal' }} />
      <Stack.Screen name="forgot-password" options={{ headerShown: false, presentation: 'modal' }} />
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <AppProvider>
            <AuthProvider>
              <GestureHandlerRootView>
                <KeyboardProvider>
                  <RootLayoutNav />
                </KeyboardProvider>
              </GestureHandlerRootView>
            </AuthProvider>
          </AppProvider>
        </QueryClientProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
