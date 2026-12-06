import { Alert } from 'react-native';

type ConfirmOptions = {
  title: string;
  message: string;
  confirm: string;
  cancel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  /** When the other button means something too ("Continue it"), not only "never mind". */
  onCancel?: () => void;
};

/** Asks before doing something that can't be undone. (Web has its own, in confirm.web.ts.) */
export function confirm({ title, message, confirm, cancel = 'Cancel', destructive, onConfirm, onCancel }: ConfirmOptions) {
  Alert.alert(title, message, [
    { text: cancel, style: 'cancel', onPress: onCancel },
    { text: confirm, style: destructive ? 'destructive' : 'default', onPress: onConfirm },
  ]);
}

/** Says something that needs no answer: one button. (A question with two buttons that do the same is `confirm` misused.) */
export function notify({ title, message, ok = 'OK' }: { title: string; message: string; ok?: string }) {
  Alert.alert(title, message, [{ text: ok }]);
}
