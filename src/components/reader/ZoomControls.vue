<script setup lang="ts">

import { computed } from 'vue';
import { MAX_SCALE, MIN_SCALE } from '@/composables/usePdfViewer';
import { useI18n } from '@/i18n';

import IconButton from '@/components/common/IconButton.vue';
import minusIcon from '@/assets/icons/minus.svg?url';
import plusIcon from '@/assets/icons/plus.svg?url';

const FITS = ['auto', 'page-width', 'page-fit'] as const;
const LEVELS = ['0.5', '0.75', '1', '1.25', '1.5', '2', '3', '4'];

const props = defineProps<{ scale: number; fit: string | null }>();
const emit = defineEmits<{ zoom: [value: string]; step: [by: number] }>();

const { t } = useI18n();
const percent = (scale: number) => `${Math.round(scale * 100)}%`;

/** The zoom reached by steps is not one of the choices, so it gets an entry of its own. */
const custom = computed(() => (LEVELS.includes(String(props.scale)) ? null : String(props.scale)));

</script>

<template>
  <div class="zoom">
    <IconButton
      :icon="minusIcon"
      :label="t.zoom.out"
      :disabled="scale <= MIN_SCALE"
      data-testid="zoom_out"
      @click="emit('step', -1)"
    />
    <select
      :value="fit ?? String(scale)"
      :aria-label="t.zoom.label"
      data-testid="zoom"
      @change="emit('zoom', ($event.target as HTMLSelectElement).value)"
    >
      <option v-for="value in FITS" :key="value" :value="value">{{ t.zoom[value] }}</option>
      <option v-if="custom && !fit" :value="custom">{{ percent(scale) }}</option>
      <option v-for="value in LEVELS" :key="value" :value="value">
        {{ percent(Number(value)) }}
      </option>
    </select>
    <IconButton
      :icon="plusIcon"
      :label="t.zoom.in"
      :disabled="scale >= MAX_SCALE"
      data-testid="zoom_in"
      @click="emit('step', 1)"
    />
  </div>
</template>

<style scoped lang="scss">

.zoom {
  @extend %fx_row_center;
  gap: 4px;

  select {
    @extend %field_control;
    width: 128px;
    min-height: 34px;
    padding: 4px 8px;
  }
}

@media (max-width: $nas_mobile_breakpoint) {
  .zoom select {
    width: 108px;
  }
}

</style>
