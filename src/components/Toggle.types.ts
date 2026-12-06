export type ToggleProps = {
  value: boolean;
  /** iOS: the switch itself was pressed or dragged. On Android the switch only shows the value: the row it sits in takes the press. */
  onChange: (value: boolean) => void;
};
