<script setup lang="ts">

import { computed, onMounted, ref, useTemplateRef } from 'vue';
import { useI18n } from '@/i18n';
import type { SearchResult } from '@/types/documents';
import { fill } from '@/utils/text';

import IconButton from '@/components/common/IconButton.vue';
import closeIcon from '@/assets/icons/close.svg?url';
import nextIcon from '@/assets/icons/down.svg?url';
import previousIcon from '@/assets/icons/up.svg?url';

const props = defineProps<{ result: SearchResult }>();
const emit = defineEmits<{ find: [query: string, backwards?: boolean]; close: [] }>();

const { t } = useI18n();
const query = ref('');
const field = useTemplateRef<HTMLInputElement>('field');

const status = computed(() => {
  const { state, current, total } = props.result;
  if (state === 'none') {
    return t.value.search.none;
  }
  return total > 0 ? fill(t.value.search.count, { current, total }) : '';
});

onMounted(() => field.value?.focus());

</script>

<template>
  <div class="search" role="search" @keydown.esc="emit('close')">
    <input
      ref="field"
      v-model="query"
      type="search"
      :aria-label="t.search.label"
      :placeholder="t.search.label"
      data-testid="search_field"
      @input="emit('find', query)"
      @keydown.enter="emit('find', query, $event.shiftKey)"
    />
    <output data-testid="search_status">{{ status }}</output>
    <IconButton
      :icon="previousIcon"
      :label="t.search.previous"
      :disabled="result.total === 0"
      data-testid="search_previous"
      @click="emit('find', query, true)"
    />
    <IconButton
      :icon="nextIcon"
      :label="t.search.next"
      :disabled="result.total === 0"
      data-testid="search_next"
      @click="emit('find', query)"
    />
    <IconButton
      :icon="closeIcon"
      :label="t.close"
      data-testid="search_close"
      @click="emit('close')"
    />
  </div>
</template>

<style scoped lang="scss">

.search {
  @extend %fx_row_center;
  gap: 4px;
  padding: 6px 12px;
  border-bottom: 1px solid var(--nas-border);
  background: var(--nas-surface);

  input {
    @extend %field_control;
    flex: 0 1 420px;
    width: auto;
  }

  output {
    @extend %nas_muted_text;
    margin-inline: 8px auto;
    font-size: 13px;
    white-space: nowrap;
  }
}

</style>
