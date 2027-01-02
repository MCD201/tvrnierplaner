<template>
  <section class="sheet">
    <header>
      <div>
        <div class="tournament">{{ name }}</div>
        <h2>{{ title }}</h2>
      </div>
      <div class="stamp numbers">{{ stamp }}</div>
    </header>
    <slot />
  </section>
</template>

<script setup lang="ts">
import { useCompetition } from "@/composables/useCompetition";

/** Ein Aushang, beginnt beim Drucken auf einer neuen Seite */
defineProps<{ title: string; stamp: string }>();
const { name } = useCompetition();
</script>

<style scoped>
.sheet + .sheet {
  break-before: page;
}
header {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 1em;
  margin-bottom: 1em;
  padding-bottom: 0.5em;
  border-bottom: 2px solid black;
}
h2 {
  margin: 0;
  font-size: 1.9em;
  font-weight: 700;
  line-height: 1.2;
}
.tournament {
  font-size: 1.1em;
}
.stamp {
  text-align: right;
  white-space: nowrap;
}
</style>
