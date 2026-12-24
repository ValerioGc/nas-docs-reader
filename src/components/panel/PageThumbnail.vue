<script setup lang="ts">

import { onBeforeUnmount, onMounted, ref } from 'vue';
import { drawPage, type Pdf } from '@/services/pdf';

const WIDTH = 124;

const props = defineProps<{ pdf: Pdf; number: number }>();

const canvas = ref<HTMLCanvasElement | null>(null);
const drawing = new AbortController();

onMounted(() => {
  if (canvas.value) {
    // A page that cannot be drawn stays blank, and its number still leads to it.
    drawPage(props.pdf, props.number, canvas.value, {
      width: WIDTH * Math.min(window.devicePixelRatio || 1, 2),
      signal: drawing.signal,
    }).catch(() => {});
  }
});
onBeforeUnmount(() => drawing.abort());

</script>

<template>
  <span class="page_thumbnail">
    <canvas ref="canvas" aria-hidden="true"></canvas>
  </span>
</template>

<style scoped lang="scss">

.page_thumbnail {
  @extend %grid_center;
  flex: 1;
  width: 100%;
  min-height: 0;

  canvas {
    max-width: 100%;
    max-height: 168px;
    border-radius: 2px;
    background: white;
    box-shadow: 0 0 0 1px var(--nas-border);
  }
}

</style>
