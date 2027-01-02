<template>
  <div class="paper" :class="[paper, landscape ? 'landscape' : 'portrait']">
    <slot />
  </div>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, watchEffect } from "vue";
import { useI18n } from "vue-i18n";

/** Papier mit Format, Rändern, Fußzeile und gemeinsamer Gestaltung */
const { paper, landscape, footer } = defineProps<{
  paper: "A4" | "A3";
  landscape?: boolean;
  /** Steht auf jeder Seite unten links */
  footer: string;
}>();
/** Kommt direkt vor dem Drucken, auch bei Strg+P */
const emit = defineEmits<{ beforePrint: [] }>();
const { t } = useI18n();

async function print() {
  emit("beforePrint");
  await nextTick();
  window.print();
}
defineExpose({ print });

const announce = () => emit("beforePrint");
window.addEventListener("beforeprint", announce);

// Papierformat, Ränder und Seitenzahl kennt nur @page
const pageStyle = document.createElement("style");
document.head.append(pageStyle);
watchEffect(() => {
  pageStyle.textContent = `@page {
  size: ${paper} ${landscape ? "landscape" : "portrait"};
  margin: 10mm 10mm 14mm;
  @bottom-left { content: "${footer}"; font: 9pt Roboto, sans-serif; }
  @bottom-right {
    content: "${t("prints.page")} " counter(page) " / " counter(pages);
    font: 9pt Roboto, sans-serif;
  }
}`;
});

onBeforeUnmount(() => {
  window.removeEventListener("beforeprint", announce);
  pageStyle.remove();
});
</script>

<style scoped>
.paper {
  width: 100%;
  font-size: 10pt;
  line-height: 1.35;
  color: black;
}
.paper.A3 {
  font-size: 14pt;
}
.paper :deep(.q-btn) {
  display: none;
}
.paper :deep(.list) {
  width: 100%;
  border-collapse: collapse;
}
.paper :deep(.list td),
.paper :deep(.list th) {
  padding: 0.35em 0.5em;
  border-bottom: 1px solid rgb(0 0 0 / 30%);
  text-align: left;
  vertical-align: top;
}
.paper :deep(.list tr) {
  break-inside: avoid;
}
.paper :deep(.tables .q-card) {
  break-inside: avoid;
}
.paper :deep(.tables table),
.paper :deep(.tables th),
.paper :deep(.tables td) {
  font-size: 1em;
}
.paper :deep(.tables .q-card__section) {
  padding: 0.5em 1em;
}
.paper :deep(.tables th),
.paper :deep(.tables td) {
  height: auto;
  padding-block: 0.3em;
}
.paper :deep(.tables h2) {
  font-size: 1.4em;
}
@media screen {
  .paper {
    overflow-x: auto;
  }
  .paper :deep(.sheet),
  .paper :deep(.report) {
    box-sizing: content-box;
    margin: 0 auto 16px;
    padding: 10mm;
    background: white;
    border: 1px solid rgb(0 0 0 / 16%);
  }
  .portrait :deep(.sheet),
  .portrait :deep(.report) {
    width: 190mm;
  }
  .landscape :deep(.sheet) {
    width: 277mm;
  }
  /* Auf dem Bildschirm verkleinert, damit A3 neben A4 gleich breit bleibt */
  .A3 {
    zoom: 0.707;
  }
  .A3.portrait :deep(.sheet),
  .A3.portrait :deep(.report) {
    width: 277mm;
  }
  .A3.landscape :deep(.sheet) {
    width: 400mm;
  }
}
</style>
