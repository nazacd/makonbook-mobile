import type { Href } from 'expo-router';
import type { LucideIcon } from 'lucide-react-native';

/** One tab: its route in (tabs), its word and its icon. */
export type TabDef = {
  name: string;
  label: string;
  icon: LucideIcon;
  /** Not a tab but a page opened over them, one press away from every tab. */
  href?: Href;
};

export type AppTabsProps = {
  /** The tabs beside the centre button, left to right: the first half sits to its left. Four at most. */
  tabs: TabDef[];
};
