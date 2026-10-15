import { Stack } from 'expo-router';

import { driveStackOptions } from '@/ui/navigation';

export default function DriveLayout() {
  return (
    <Stack screenOptions={driveStackOptions}>
      <Stack.Screen name="[id]" options={{ title: 'Drive' }} />
    </Stack>
  );
}
