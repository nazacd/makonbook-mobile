import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

export type SectionProps = {
  /** Named above the group. */
  title?: string;
  /** A line of explanation under the group. */
  footer?: string;
  /** The rows: ListRow elements, or anything else that belongs in the group. */
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
};
