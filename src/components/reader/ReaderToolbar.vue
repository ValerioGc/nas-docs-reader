<script setup lang="ts">

import { computed } from 'vue';
import { useI18n } from '@/i18n';
import { folderLabel, nameOf } from '@/utils/paths';

import IconButton from '@/components/common/IconButton.vue';
import ReaderMenu from '@/components/reader/ReaderMenu.vue';
import backIcon from '@/assets/icons/back.svg?url';
import searchIcon from '@/assets/icons/search.svg?url';

const props = defineProps<{ path: string; searching: boolean }>();
const emit = defineEmits<{
  search: [];
  open: [];
  print: [];
  download: [];
  info: [];
  close: [];
}>();

const { t } = useI18n();
const name = computed(() => nameOf(props.path));
const folder = computed(() => folderLabel(props.path));

</script>

<template>
  <header class="toolbar">
    <IconButton
      :icon="backIcon"
      :label="t.closeDocument"
      data-testid="close"
      @click="emit('close')"
    />
    <div class="toolbar_document">
      <h1 :title="name">{{ name }}</h1>
      <p v-if="folder" :title="folder">{{ folder }}</p>
    </div>
    <slot></slot>
    <div class="toolbar_actions">
      <IconButton
        :icon="searchIcon"
        :label="t.search.open"
        :pressed="searching"
        data-testid="search"
        @click="emit('search')"
      />
      <ReaderMenu
        @open="emit('open')"
        @print="emit('print')"
        @download="emit('download')"
        @info="emit('info')"
      />
    </div>
  </header>
</template>

<style scoped lang="scss">

.toolbar {
  @extend %fx_row_center;
  gap: 10px;
  padding: 8px 12px;
  border-bottom: 1px solid var(--nas-border);
  background: var(--nas-surface);
}

.toolbar_document {
  flex: 1;
  min-width: 0;

  h1,
  p {
    @extend %text_ellipsis;
    margin: 0;
  }

  h1 {
    font-size: 15px;
  }

  p {
    @extend %nas_muted_text;
    font-size: 12px;
  }
}

.toolbar_actions {
  @extend %fx_row_center;
  flex: 1;
  justify-content: flex-end;
  gap: 4px;
}

@media (max-width: $nas_mobile_breakpoint) {
  .toolbar {
    gap: 6px;
    padding: 6px 8px;
  }

  .toolbar_actions {
    flex: none;
  }
}

</style>
