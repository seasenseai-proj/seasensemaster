declare module 'react-native-safe-area-context' {
  import type { ComponentType, PropsWithChildren } from 'react';
  import type { StyleProp, ViewProps, ViewStyle } from 'react-native';

  export interface EdgeInsets {
    top: number;
    right: number;
    bottom: number;
    left: number;
  }

  export interface Rect {
    x: number;
    y: number;
    width: number;
    height: number;
  }

  export interface Metrics {
    insets: EdgeInsets;
    frame: Rect;
  }

  export type Edge = 'top' | 'right' | 'bottom' | 'left';

  export interface SafeAreaViewProps extends ViewProps {
    edges?: readonly Edge[];
    mode?: 'padding' | 'margin';
    style?: StyleProp<ViewStyle>;
  }

  export const initialWindowMetrics: Metrics | null;
  export const SafeAreaProvider: ComponentType<
    PropsWithChildren<{ initialMetrics?: Metrics | null; style?: StyleProp<ViewStyle> }>
  >;
  export const SafeAreaView: ComponentType<SafeAreaViewProps>;
  export function useSafeAreaInsets(): EdgeInsets;
}
