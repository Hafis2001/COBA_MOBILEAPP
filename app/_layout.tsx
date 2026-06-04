import { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { initDatabase } from '../src/database/db';
import Colors from '../src/constants/Colors';

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [dbInitialized, setDbInitialized] = useState(false);

  useEffect(() => {
    async function prepare() {
      try {
        // Initialize the database
        await initDatabase();
      } catch (error) {
        console.error('Database initialization failed', error);
      } finally {
        // Tell the application to render
        setDbInitialized(true);
      }
    }

    prepare();
  }, []);

  useEffect(() => {
    if (dbInitialized) {
      // Hide the splash screen once the app is ready
      SplashScreen.hideAsync();
    }
  }, [dbInitialized]);

  if (!dbInitialized) {
    return null;
  }

  return (
    <Stack>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen 
        name="new-order" 
        options={{ 
          presentation: 'modal', 
          headerTitle: 'Create Order',
          headerStyle: { backgroundColor: Colors.surface },
          headerTintColor: Colors.text,
          headerShadowVisible: false,
        }} 
      />
      <Stack.Screen 
        name="detailed-report" 
        options={{ 
          headerShown: false,
        }} 
      />
    </Stack>
  );
}
