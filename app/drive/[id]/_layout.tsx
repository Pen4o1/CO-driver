import { Stack } from 'expo-router';

import { driveStackOptions } from '@/ui/navigation';

export default function DriveIdLayout() {
  return (
    <Stack screenOptions={driveStackOptions}>
      <Stack.Screen name="index" options={{ title: 'Drive' }} />
      <Stack.Screen name="summary" options={{ title: 'Summary' }} />
    </Stack>
  );
}
