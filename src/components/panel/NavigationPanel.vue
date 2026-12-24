<script setup lang="ts">

import { onMounted, ref } from 'vue';
import { useI18n } from '@/i18n';
import { readOutline, type Pdf } from '@/services/pdf';
import type { OutlineEntry } from '@/types/documents';

import IconButton from '@/components/common/IconButton.vue';
import OutlineList from '@/components/panel/OutlineList.vue';
import PageThumbnails from '@/components/panel/PageThumbnails.vue';
import closeIcon from '@/assets/icons/close.svg?url';

/** `overlay` lays the panel over the pages, where there is no room beside them. */
const props = defineProps<{ pdf: Pdf; page: number; overlay: boolean }>();
const emit = defineEmits<{ go: [page: number]; follow: [entry: OutlineEntry]; close: [] }>();

const { t } = useI18n();
const outline = ref<OutlineEntry[]>([]);
const tab = ref<'pages' | 'outline'>('pages');

onMounted(async () => {
  outline.value = await readOutline(props.pdf).catch(() => []);
});

</script>

<template>
  <div
    v-if="overlay"
    class="panel_backdrop"
    data-testid="panel_backdrop"
    @click="emit('close')"
  ></div>
  <aside
    class="panel"
    :class="{ is_overlay: overlay }"
    :aria-label="t.panel.label"
    data-testid="panel"
    @keydown.esc="overlay && emit('close')"
  >
    <header v-if="overlay || outline.length > 0" class="panel_heading">
      <div v-if="outline.length > 0" class="panel_tabs" role="tablist">
        <button
          v-for="name in ['pages', 'outline'] as const"
          :key="name"
          type="button"
          role="tab"
          :aria-selected="tab === name"
          :data-testid="`tab_${name}`"
          @click="tab = name"
        >
          {{ t.panel[name] }}
        </button>
      </div>
      <strong v-else>{{ t.panel.pages }}</strong>
      <IconButton
        v-if="overlay"
        :icon="closeIcon"
        :label="t.close"
        data-testid="panel_close"
        @click="emit('close')"
      />
    </header>
    <PageThumbnails
      v-if="tab === 'pages'"
      :pdf="pdf"
      :page="page"
      :columns="overlay ? 2 : 1"
      @go="emit('go', $event)"
    />
    <nav v-else class="panel_outline" :aria-label="t.panel.outline">
      <OutlineList :entries="outline" @follow="emit('follow', $event)" />
    </nav>
  </aside>
</template>

<style scoped lang="scss">

.panel {
  @extend %fx_column;
  flex: none;
  width: 220px;
  min-height: 0;
  border-inline-end: 1px solid var(--nas-border);
  background: var(--nas-surface);

  &.is_overlay {
    position: absolute;
    inset-block: 0;
    inset-inline-start: 0;
    z-index: 2;
    width: min(340px, 88%);
    box-shadow: var(--shadow);
  }
}

.panel_backdrop {
  position: absolute;
  inset: 0;
  z-index: 2;
  background: $nas_modal_backdrop;
}

.panel_heading {
  @extend %fx_between;
  gap: 8px;
  padding: 8px;
}

.panel_tabs {
  display: grid;
  flex: 1;
  grid-template-columns: 1fr 1fr;

  button {
    padding: 8px;
    border: 0;
    border-bottom: 2px solid var(--nas-border);
    background: none;
    color: var(--nas-muted);

    &[aria-selected='true'] {
      border-color: $accent;
      color: var(--nas-foreground);
      font-weight: 600;
    }
  }
}

.panel_outline {
  flex: 1;
  min-height: 0;
  padding: 4px 8px 12px;
  overflow: auto;
}

</style>
