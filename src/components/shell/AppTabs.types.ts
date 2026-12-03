import type { LucideIcon } from 'lucide-react-native';

/** One tab: its route in (tabs), its word and its icon. */
export type TabDef = {
  name: string;
  label: string;
  icon: LucideIcon;
};

export type AppTabsProps = {
  /** The tabs beside the centre button, left to right: the first half sits to its left. Four at most. */
  tabs: TabDef[];
};
