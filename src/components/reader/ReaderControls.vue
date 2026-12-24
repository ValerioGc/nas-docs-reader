<script setup lang="ts">

import { useI18n } from '@/i18n';

import IconButton from '@/components/common/IconButton.vue';
import PageSelector from '@/components/reader/PageSelector.vue';
import ZoomControls from '@/components/reader/ZoomControls.vue';
import pagesIcon from '@/assets/icons/pages.svg?url';

defineProps<{
  panelOpen: boolean;
  page: number;
  pages: number;
  scale: number;
  fit: string | null;
}>();
const emit = defineEmits<{
  panel: [];
  go: [page: number];
  zoom: [value: string];
  step: [by: number];
}>();

const { t } = useI18n();

</script>

<template>
  <div class="controls">
    <IconButton
      :icon="pagesIcon"
      :label="t.panel.label"
      :pressed="panelOpen"
      data-testid="toggle_panel"
      @click="emit('panel')"
    />
    <PageSelector :page="page" :pages="pages" @go="emit('go', $event)" />
    <ZoomControls
      :scale="scale"
      :fit="fit"
      @zoom="emit('zoom', $event)"
      @step="emit('step', $event)"
    />
  </div>
</template>

<style scoped lang="scss">

.controls {
  @extend %fx_row_center;
  flex: none;
  gap: 12px;
}

@media (max-width: $nas_mobile_breakpoint) {
  .controls {
    gap: 4px;
  }
}

</style>
