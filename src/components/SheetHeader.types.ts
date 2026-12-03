export type SheetHeaderProps = {
  title: string;
  onClose: () => void;
  /** The word on the closing control. "Done" by default; parents read it in their language. */
  closeLabel?: string;
};
