import { onBeforeUnmount, ref } from "vue";

/** Aktuelle Uhrzeit, alle zehn Sekunden erneuert */
export function useNow() {
  const now = ref(new Date());
  const timer = setInterval(() => (now.value = new Date()), 10_000);
  onBeforeUnmount(() => clearInterval(timer));
  return now;
}
