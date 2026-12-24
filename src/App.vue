<script setup lang="ts">

import { defineAsyncComponent, onBeforeUnmount, onMounted } from 'vue';
import { NasLoading } from '@valeriogc/nas-base-app';
import { useDocument } from '@/composables/useDocument';
import { useNasLauncherContext } from '@/composables/useNasLauncherContext';
import { useRecent } from '@/composables/useRecent';

import PasswordDialog from '@/components/dialogs/PasswordDialog.vue';
import HomeView from '@/components/home/HomeView.vue';

/** PDF.js is loaded with the first document, not with the list of the recent ones. */
const ReaderView = defineAsyncComponent(() => import('@/components/reader/ReaderView.vue'));

const { t } = useNasLauncherContext();
const { recent, remember, forget, clear } = useRecent();
const { path, pdf, loading, error, password, choose, open, unlock, cancel, close } =
  useDocument(remember);

function shortcut(event: KeyboardEvent) {
  if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'o') {
    event.preventDefault();
    if (!loading.value) {
      void choose();
    }
  }
}

onMounted(() => window.addEventListener('keydown', shortcut));
onBeforeUnmount(() => window.removeEventListener('keydown', shortcut));

</script>

<template>
  <main class="documents app_surface">
    <ReaderView
      v-if="pdf && path"
      :key="pdf.fingerprints[0] + path"
      :pdf="pdf"
      :path="path"
      :error="error"
      @open="choose"
      @close="close"
    />
    <HomeView
      v-else
      :recent="recent"
      :busy="loading"
      :error="error"
      @choose="choose"
      @open="open"
      @forget="forget"
      @clear="clear"
    />

    <div v-if="loading && !password" class="documents_loading" data-testid="loading">
      <NasLoading :label="t.loading" />
    </div>
    <PasswordDialog v-if="password" :wrong="password.wrong" @unlock="unlock" @cancel="cancel" />
  </main>
</template>

<style scoped lang="scss">

.documents {
  @extend %fx_column;
  position: relative;
  height: 100dvh;
  overflow: hidden;
}

.documents_loading {
  @extend %grid_center;
  position: absolute;
  inset: 0;
  z-index: 4;
  background: color-mix(in srgb, var(--nas-surface) 80%, transparent);
}

</style>
