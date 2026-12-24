<script setup lang="ts">

import { ref, watch } from 'vue';
import { useI18n } from '@/i18n';

import IconButton from '@/components/common/IconButton.vue';
import nextIcon from '@/assets/icons/down.svg?url';
import previousIcon from '@/assets/icons/up.svg?url';

const props = defineProps<{ page: number; pages: number }>();
const emit = defineEmits<{ go: [page: number] }>();

const { t } = useI18n();
/** What is being written, which becomes the page only when it is confirmed. */
const written = ref(String(props.page));

function restore() {
  written.value = String(props.page);
}

watch(() => props.page, restore);

function confirm() {
  const page = Number(written.value);
  if (Number.isInteger(page) && page >= 1 && page <= props.pages && page !== props.page) {
    emit('go', page);
  } else {
    restore();
  }
}

</script>

<template>
  <div class="pages">
    <IconButton
      :icon="previousIcon"
      :label="t.previousPage"
      :disabled="page <= 1"
      data-testid="previous_page"
      @click="emit('go', page - 1)"
    />
    <input
      v-model="written"
      type="text"
      inputmode="numeric"
      maxlength="6"
      :aria-label="t.page"
      data-testid="page"
      @focus="($event.target as HTMLInputElement).select()"
      @change="confirm"
      @keydown.esc="restore"
    />
    <span data-testid="page_count">/ {{ pages }}</span>
    <IconButton
      :icon="nextIcon"
      :label="t.nextPage"
      :disabled="page >= pages"
      data-testid="next_page"
      @click="emit('go', page + 1)"
    />
  </div>
</template>

<style scoped lang="scss">

.pages {
  @extend %fx_row_center;
  gap: 4px;

  input {
    @extend %field_control;
    width: 52px;
    min-height: 34px;
    padding: 4px;
    text-align: center;
  }

  span {
    @extend %nas_muted_text;
    font-size: 14px;
    white-space: nowrap;
  }
}

</style>
