<template>
  <q-dialog v-model="open">
    <q-card style="width: 480px">
      <q-card-section class="text-h6">{{
        t("teams.pasteTitle")
      }}</q-card-section>
      <q-card-section class="q-pt-none">
        <q-input
          v-model="pasted"
          type="textarea"
          autofocus
          outlined
          input-style="min-height: 240px"
          :label="t('teams.heading')"
          :hint="t('teams.pasteHint')"
        />
      </q-card-section>
      <q-card-actions align="right">
        <q-btn v-close-popup flat no-caps :label="t('app.cancel')" />
        <q-btn
          unelevated
          no-caps
          color="primary"
          :disable="pastedNames.length === 0"
          :label="t('teams.pasteAction', pastedNames.length)"
          @click="addPasted"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";

/** Mehrere Teams auf einmal, ein Name pro Zeile */
const open = defineModel<boolean>({ required: true });
const { known, limit } = defineProps<{ known: string[]; limit: number }>();
const emit = defineEmits<{ add: [names: string[]] }>();
const { t } = useI18n();
const pasted = ref("");

const normalize = (name: string) => name.trim().toLocaleLowerCase("de");

const pastedNames = computed(() => {
  const seen = new Set(known.map(normalize));
  const names: string[] = [];
  for (const line of pasted.value.split("\n")) {
    const name = line.trim().slice(0, 60);
    if (!name || seen.has(normalize(name))) continue;
    seen.add(normalize(name));
    names.push(name);
  }
  return names.slice(0, limit - known.length);
});

function addPasted() {
  emit("add", pastedNames.value);
  pasted.value = "";
  open.value = false;
}
</script>
