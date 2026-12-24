<script setup lang="ts">

import type { OutlineEntry } from '@/types/documents';

import OutlineItem from '@/components/panel/OutlineItem.vue';

defineProps<{ entries: OutlineEntry[] }>();
const emit = defineEmits<{ follow: [entry: OutlineEntry] }>();

</script>

<template>
  <ul class="outline">
    <OutlineItem
      v-for="(entry, index) in entries"
      :key="index"
      :entry="entry"
      @follow="emit('follow', $event)"
    />
  </ul>
</template>

<style scoped lang="scss">

.outline {
  @extend %reset_list;
}

</style>
