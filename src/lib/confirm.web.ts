type ConfirmOptions = {
  title: string;
  message: string;
  confirm: string;
  cancel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel?: () => void;
};

// React Native Web has no Alert: the browser's own dialog (development builds).
export function confirm({ title, message, onConfirm, onCancel }: ConfirmOptions) {
  if (window.confirm(`${title}\n\n${message}`)) onConfirm();
  else onCancel?.();
}

export function notify({ title, message }: { title: string; message: string; ok?: string }) {
  window.alert(`${title}\n\n${message}`);
}
