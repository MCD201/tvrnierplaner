import { register } from "register-service-worker";

import { offlineReady, waitingVersion } from "@/services/app-update";

register(import.meta.env.QUASAR_SERVICE_WORKER_FILE, {
  cached: () => (offlineReady.value = true),
  updated: registration => (waitingVersion.value = registration.waiting)
});

// Nach einem Wechsel fehlen dem alten Stand seine Dateien, deshalb laden alle
// Fenster neu. Beim allerersten Besuch gibt es noch keinen alten Stand.
if (navigator.serviceWorker?.controller)
  navigator.serviceWorker.addEventListener(
    "controllerchange",
    () => window.location.reload(),
    { once: true }
  );
