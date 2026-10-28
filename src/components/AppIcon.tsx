import { Lucide } from '@react-native-vector-icons/lucide';
import type { ComponentProps } from 'react';

export type AppIconName = ComponentProps<typeof Lucide>['name'];

export function AppIcon({
  name, size = 22, color,
}: { name: AppIconName; size?: number; color: string }) {
  return <Lucide name={name} color={color} size={size} />;
}
