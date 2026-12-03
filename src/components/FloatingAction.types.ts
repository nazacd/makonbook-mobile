import type { LucideIcon } from 'lucide-react-native';
import type { StyleProp, ViewStyle } from 'react-native';

export type FloatingActionProps = {
  icon: LucideIcon;
  /** Always read by screen readers; drawn beside the icon when extended. */
  label: string;
  onPress: () => void;
  /** Shows the label beside the icon. */
  extended?: boolean;
  accessibilityHint?: string;
  /** Where it floats: position, bottom, right. */
  style?: StyleProp<ViewStyle>;
};
