import { useQuasar, type QDialogOptions } from "quasar";
import { useI18n } from "vue-i18n";

/** Rückfrage als Promise: true bei Zustimmung, sonst false */
export function useConfirm() {
  const $q = useQuasar();
  const { t } = useI18n();

  return (
    title: string,
    message: string,
    ok: string,
    color: "negative" | "primary" = "negative"
  ) =>
    new Promise<boolean>(resolve => {
      const options: QDialogOptions = {
        title,
        message,
        ok: { label: ok, color, unelevated: true, noCaps: true },
        cancel: { label: t("app.cancel"), flat: true, noCaps: true },
        focus: "cancel"
      };
      $q.dialog(options)
        .onOk(() => resolve(true))
        .onDismiss(() => resolve(false));
    });
}
