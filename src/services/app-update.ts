import { ref, shallowRef } from "vue";

/** Alle Dateien liegen im Browser, die App startet jetzt auch ohne Internet */
export const offlineReady = ref(false);

/**
 * Neue Version, die auf den Wechsel wartet. Sie übernimmt nie von selbst,
 * damit sich die App während eines Turniers nicht ändert.
 */
export const waitingVersion = shallowRef<ServiceWorker | null>(null);

export function switchVersion() {
  waitingVersion.value?.postMessage({ type: "SKIP_WAITING" });
}
