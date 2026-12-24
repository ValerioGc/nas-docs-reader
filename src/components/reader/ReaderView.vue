<script setup lang="ts">

import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useMobileViewport } from '@/composables/useMobileViewport';
import { usePdfViewer } from '@/composables/usePdfViewer';
import { useI18n } from '@/i18n';
import { downloadFile } from '@/services/files';
import type { Pdf } from '@/services/pdf';
import type { DocumentError, OutlineEntry } from '@/types/documents';
import { isEditing } from '@/utils/focus';

import InfoDialog from '@/components/dialogs/InfoDialog.vue';
import PrintDialog from '@/components/dialogs/PrintDialog.vue';
import NavigationPanel from '@/components/panel/NavigationPanel.vue';
import ReaderControls from '@/components/reader/ReaderControls.vue';
import ReaderToolbar from '@/components/reader/ReaderToolbar.vue';
import SearchBar from '@/components/reader/SearchBar.vue';

const PANEL_KEY = 'nas-docs-reader-panel';

const props = defineProps<{ pdf: Pdf; path: string; error: DocumentError | null }>();
const emit = defineEmits<{ open: []; close: [] }>();

const { t } = useI18n();
const { isMobile } = useMobileViewport();
const container = ref<HTMLDivElement | null>(null);
const { page, scale, fit, search, setZoom, zoomBy, goTo, follow, find, endSearch } = usePdfViewer(
  props.pdf,
  container,
);

/** Beside the pages on a wide window, where it stays as it was left, and over them on a phone. */
const panelOpen = ref(!isMobile.value && localStorage.getItem(PANEL_KEY) !== 'off');
const searching = ref(false);
const dialog = ref<'info' | 'print' | null>(null);

function togglePanel() {
  panelOpen.value = !panelOpen.value;
  if (!isMobile.value) {
    localStorage.setItem(PANEL_KEY, panelOpen.value ? 'on' : 'off');
  }
}

watch(isMobile, (mobile) => {
  panelOpen.value = !mobile && localStorage.getItem(PANEL_KEY) !== 'off';
});

/** On a phone the panel covers the page just chosen. */
function leavePanel() {
  if (isMobile.value) {
    panelOpen.value = false;
  }
}

function goToPage(number: number) {
  goTo(number);
  leavePanel();
}

function followEntry(entry: OutlineEntry) {
  follow(entry);
  leavePanel();
}

function closeSearch() {
  searching.value = false;
  endSearch();
  container.value?.focus();
}

const COMMANDS: Record<string, () => void> = {
  f: () => (searching.value = true),
  p: () => (dialog.value = 'print'),
  '+': () => zoomBy({ steps: 1 }),
  '=': () => zoomBy({ steps: 1 }),
  '-': () => zoomBy({ steps: -1 }),
  '0': () => setZoom('auto'),
};
const KEYS: Record<string, () => void> = {
  ArrowLeft: () => goTo(page.value - 1),
  ArrowRight: () => goTo(page.value + 1),
  Home: () => goTo(1),
  End: () => goTo(props.pdf.numPages),
};

function shortcut(event: KeyboardEvent) {
  if (event.altKey || dialog.value) {
    return;
  }
  const command = event.ctrlKey || event.metaKey;
  const run = command
    ? COMMANDS[event.key.toLowerCase()]
    : !event.shiftKey && !isEditing(event.target) && KEYS[event.key];
  if (run) {
    event.preventDefault();
    run();
  }
}

onMounted(() => {
  window.addEventListener('keydown', shortcut);
  container.value?.focus();
});
onBeforeUnmount(() => window.removeEventListener('keydown', shortcut));

</script>

<template>
  <div class="reader">
    <ReaderToolbar
      :path="path"
      :searching="searching"
      @search="searching ? closeSearch() : (searching = true)"
      @open="emit('open')"
      @print="dialog = 'print'"
      @download="downloadFile(path)"
      @info="dialog = 'info'"
      @close="emit('close')"
    >
      <ReaderControls
        v-if="!isMobile"
        :panel-open="panelOpen"
        :page="page"
        :pages="pdf.numPages"
        :scale="scale"
        :fit="fit"
        @panel="togglePanel"
        @go="goTo"
        @zoom="setZoom"
        @step="zoomBy({ steps: $event })"
      />
    </ReaderToolbar>
    <SearchBar v-if="searching" :result="search" @find="find" @close="closeSearch" />
    <p v-if="error" class="alert_error" role="alert" data-testid="open_error">
      {{ t.errors[error] }}
    </p>

    <div class="reader_body">
      <NavigationPanel
        v-if="panelOpen"
        :pdf="pdf"
        :page="page"
        :overlay="isMobile"
        @go="goToPage"
        @follow="followEntry"
        @close="panelOpen = false"
      />
      <div class="reader_pages">
        <div
          ref="container"
          class="reader_scroll nas_selectable"
          tabindex="0"
          role="document"
          :aria-label="t.pagesOfDocument"
          data-testid="pages"
        >
          <div class="pdfViewer"></div>
        </div>
      </div>
    </div>

    <ReaderControls
      v-if="isMobile"
      class="reader_bottom"
      :panel-open="panelOpen"
      :page="page"
      :pages="pdf.numPages"
      :scale="scale"
      :fit="fit"
      @panel="togglePanel"
      @go="goTo"
      @zoom="setZoom"
      @step="zoomBy({ steps: $event })"
    />

    <InfoDialog v-if="dialog === 'info'" :pdf="pdf" :path="path" @close="dialog = null" />
    <PrintDialog v-if="dialog === 'print'" :pdf="pdf" @close="dialog = null" />
  </div>
</template>

<style scoped lang="scss">

.reader {
  @extend %fx_column;
  flex: 1;
  min-height: 0;
}

.reader_body {
  position: relative;
  display: flex;
  flex: 1;
  min-height: 0;
}

.reader_pages {
  position: relative;
  flex: 1;
  min-width: 0;
}

// PDF.js measures the pages against this element, which has to be absolutely positioned.
.reader_scroll {
  position: absolute;
  inset: 0;
  overflow: auto;
  outline: none;
  background: var(--nas-sunken);
}

.reader_bottom {
  justify-content: space-between;
  padding: 6px 10px;
  border-top: 1px solid var(--nas-border);
  background: var(--nas-surface);
}

.alert_error {
  margin: 8px 12px;
}

</style>
