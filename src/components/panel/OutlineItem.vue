<script setup lang="ts">

import { ref } from 'vue';
import { NasIcon } from '@valeriogc/nas-base-app';
import { useI18n } from '@/i18n';
import type { OutlineEntry } from '@/types/documents';
import { fill } from '@/utils/text';

import OutlineList from '@/components/panel/OutlineList.vue';
import downIcon from '@/assets/icons/down.svg?url';

const props = defineProps<{ entry: OutlineEntry }>();
const emit = defineEmits<{ follow: [entry: OutlineEntry] }>();

const { t } = useI18n();
const expanded = ref(props.entry.open);

</script>

<template>
  <li>
    <div class="outline_row">
      <button
        v-if="entry.entries.length > 0"
        type="button"
        class="outline_toggle"
        :class="{ is_open: expanded }"
        :aria-label="fill(t.panel.expand, { title: entry.title })"
        :aria-expanded="expanded"
        data-testid="outline_toggle"
        @click="expanded = !expanded"
      >
        <NasIcon :svg="downIcon" />
      </button>
      <a
        v-if="entry.url"
        class="outline_entry"
        :href="entry.url"
        target="_blank"
        rel="noopener noreferrer"
      >
        {{ entry.title }}
      </a>
      <button
        v-else
        type="button"
        class="outline_entry"
        data-testid="outline_entry"
        @click="emit('follow', entry)"
      >
        {{ entry.title }}
      </button>
    </div>
    <OutlineList
      v-if="expanded && entry.entries.length > 0"
      class="outline_inner"
      :entries="entry.entries"
      @follow="emit('follow', $event)"
    />
  </li>
</template>

<style scoped lang="scss">

.outline_row {
  display: flex;
  align-items: flex-start;
}

.outline_toggle {
  --app-icon-size: 14px;
  @extend %grid_center;
  flex: none;
  width: 24px;
  height: 32px;
  padding: 0;
  border: 0;
  background: none;
  transform: rotate(-90deg);

  &.is_open {
    transform: none;
  }
}

.outline_entry {
  flex: 1;
  min-width: 0;
  padding: 6px 8px;
  border: 0;
  border-radius: 6px;
  background: none;
  color: var(--nas-foreground);
  font-size: 14px;
  line-height: 1.4;
  overflow-wrap: anywhere;
  text-align: start;
  text-decoration: none;

  &:hover {
    background: $hover;
  }
}

.outline_inner {
  padding-inline-start: 14px;
}

</style>
