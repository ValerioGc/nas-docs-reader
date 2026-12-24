<script setup lang="ts">

import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { useVirtualList } from '@/composables/useVirtualList';
import { useI18n } from '@/i18n';
import type { Pdf } from '@/services/pdf';
import { fill } from '@/utils/text';

import PageThumbnail from '@/components/panel/PageThumbnail.vue';

/** Height of a page and of its number. */
const ROW_HEIGHT = 206;

const props = defineProps<{ pdf: Pdf; page: number; columns: number }>();
const emit = defineEmits<{ go: [page: number] }>();

const { t } = useI18n();
const rowCount = computed(() => Math.ceil(props.pdf.numPages / props.columns));
const { container, range, offset, total, onScroll } = useVirtualList(rowCount, ref(ROW_HEIGHT));

const shown = computed(() => {
  const first = range.value.start * props.columns;
  const last = Math.min(range.value.end * props.columns, props.pdf.numPages);
  return Array.from({ length: last - first }, (_, index) => first + index + 1);
});

/** Brings the current page into view, without moving a list that shows it already. */
function reveal(centered: boolean) {
  const list = container.value;
  if (!list) {
    return;
  }
  const top = Math.floor((props.page - 1) / props.columns) * ROW_HEIGHT;
  const visible = top >= list.scrollTop && top + ROW_HEIGHT <= list.scrollTop + list.clientHeight;
  if (centered || !visible) {
    list.scrollTop = top - (list.clientHeight - ROW_HEIGHT) / 2;
  }
}

onMounted(async () => {
  await nextTick();
  reveal(true);
});
watch(
  () => props.page,
  () => reveal(false),
);

</script>

<template>
  <div ref="container" class="thumbnails" @scroll.passive="onScroll">
    <div :style="{ height: `${total}px` }">
      <ul
        :style="{
          transform: `translateY(${offset}px)`,
          gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
          gridAutoRows: `${ROW_HEIGHT}px`,
        }"
      >
        <li v-for="number in shown" :key="number">
          <button
            type="button"
            class="thumbnail"
            :aria-label="fill(t.goToPage, { page: number })"
            :aria-current="number === page ? 'page' : undefined"
            data-testid="thumbnail"
            @click="emit('go', number)"
          >
            <PageThumbnail :pdf="pdf" :number="number" />
            <span>{{ number }}</span>
          </button>
        </li>
      </ul>
    </div>
  </div>
</template>

<style scoped lang="scss">

.thumbnails {
  flex: 1;
  min-height: 0;
  overflow: auto;

  ul {
    @extend %reset_list;
    display: grid;
  }
}

.thumbnail {
  @extend %fx_column;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
  width: 100%;
  height: 100%;
  padding: 6px;
  border: 0;
  background: none;
  color: var(--nas-muted);
  font-size: 12px;

  &[aria-current] {
    color: $accent;
    font-weight: 700;

    :deep(canvas) {
      outline: 2px solid $accent;
    }
  }
}

</style>
