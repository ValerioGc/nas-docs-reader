<script setup lang="ts">

import { computed, useId } from 'vue';
import { NasIcon } from '@valeriogc/nas-base-app';
import { usePopup } from '@/composables/usePopup';
import { useI18n } from '@/i18n';

import IconButton from '@/components/common/IconButton.vue';
import downloadIcon from '@/assets/icons/download.svg?url';
import infoIcon from '@/assets/icons/info.svg?url';
import moreIcon from '@/assets/icons/more.svg?url';
import openIcon from '@/assets/icons/open.svg?url';
import printIcon from '@/assets/icons/print.svg?url';

const emit = defineEmits<{ open: []; print: []; download: []; info: [] }>();

const { t } = useI18n();
const { expanded, root, close } = usePopup();
const id = useId();

const actions = computed(() => [
  { id: 'open', label: t.value.open, icon: openIcon, keys: 'Ctrl+O', run: () => emit('open') },
  {
    id: 'print',
    label: t.value.print.title,
    icon: printIcon,
    keys: 'Ctrl+P',
    run: () => emit('print'),
  },
  {
    id: 'download',
    label: t.value.download,
    icon: downloadIcon,
    keys: '',
    run: () => emit('download'),
  },
  { id: 'info', label: t.value.info.heading, icon: infoIcon, keys: '', run: () => emit('info') },
]);

function choose(run: () => void) {
  close();
  run();
}

</script>

<template>
  <div ref="root" class="menu" @keydown.esc.stop="close()">
    <IconButton
      :icon="moreIcon"
      :label="t.actions"
      :aria-expanded="expanded"
      :aria-controls="`${id}_menu`"
      data-testid="actions"
      @click="expanded = !expanded"
    />
    <div v-if="expanded" :id="`${id}_menu`" class="menu_popup">
      <button
        v-for="action in actions"
        :key="action.id"
        type="button"
        class="menu_action"
        :data-testid="`action_${action.id}`"
        @click="choose(action.run)"
      >
        <NasIcon :svg="action.icon" />
        <span class="menu_label">{{ action.label }}</span>
        <kbd v-if="action.keys">{{ action.keys }}</kbd>
      </button>
    </div>
  </div>
</template>

<style scoped lang="scss">

.menu {
  position: relative;
  display: flex;
}

.menu_popup {
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  z-index: 3;
  display: grid;
  min-width: 240px;
  padding: 4px;
  border: 1px solid var(--nas-border);
  border-radius: $radius;
  background: var(--nas-surface);
  box-shadow: var(--shadow);
}

.menu_action {
  --app-icon-size: #{$icon_size};
  @extend %fx_row_center;
  gap: $icon_gap;
  width: 100%;
  padding: 10px;
  border: 0;
  border-radius: 6px;
  background: none;
  color: var(--nas-foreground);
  text-align: start;

  &:hover {
    background: $hover;
  }
}

.menu_label {
  white-space: nowrap;
}

kbd {
  @extend %nas_muted_text;
  margin-inline-start: auto;
  font-family: inherit;
  font-size: 12px;
  white-space: nowrap;
}

@media (hover: none) {
  kbd {
    display: none;
  }
}

</style>
