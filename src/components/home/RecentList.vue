<script setup lang="ts">

import { NasIcon } from '@valeriogc/nas-base-app';
import { useI18n } from '@/i18n';
import type { RecentDocument } from '@/types/documents';
import { folderLabel, nameOf } from '@/utils/paths';
import { fill } from '@/utils/text';

import IconButton from '@/components/common/IconButton.vue';
import closeIcon from '@/assets/icons/close.svg?url';
import documentIcon from '@/assets/icons/document.svg?url';

defineProps<{ recent: RecentDocument[]; busy: boolean }>();
const emit = defineEmits<{ open: [path: string]; forget: [path: string]; clear: [] }>();

const { locale, t } = useI18n();

function detailOf({ path, openedAt }: RecentDocument): string {
  const day = new Date(openedAt).toLocaleDateString(locale.value, { dateStyle: 'medium' });
  return [folderLabel(path), day].filter(Boolean).join(' · ');
}

</script>

<template>
  <section>
    <header class="recent_heading">
      <h2>{{ t.recent.title }}</h2>
      <button
        type="button"
        class="app_button app_button--small"
        data-testid="clear_recent"
        @click="emit('clear')"
      >
        {{ t.recent.clear }}
      </button>
    </header>
    <ul class="recent_list">
      <li v-for="item in recent" :key="item.path" data-testid="recent_document">
        <button
          type="button"
          class="recent_open"
          :disabled="busy"
          :title="nameOf(item.path)"
          data-testid="open_recent"
          @click="emit('open', item.path)"
        >
          <NasIcon :svg="documentIcon" />
          <span class="recent_text">
            <strong>{{ nameOf(item.path) }}</strong>
            <small>{{ detailOf(item) }}</small>
          </span>
        </button>
        <IconButton
          :icon="closeIcon"
          :label="fill(t.recent.remove, { name: nameOf(item.path) })"
          data-testid="forget_recent"
          @click="emit('forget', item.path)"
        />
      </li>
    </ul>
  </section>
</template>

<style scoped lang="scss">

.recent_heading {
  @extend %fx_between;
  margin-bottom: 8px;

  h2 {
    @extend %nas_muted_text;
    margin: 0;
    font-size: 14px;
  }
}

.recent_list {
  @extend %reset_list;
  border: 1px solid var(--nas-border);
  border-radius: $radius;
  background: var(--nas-surface);

  li {
    @extend %fx_row_center;
    gap: 4px;
    padding-inline-end: 8px;

    & + li {
      border-top: 1px solid var(--nas-border);
    }
  }
}

.recent_open {
  --app-icon-size: 24px;
  @extend %fx_row_center;
  flex: 1;
  gap: 12px;
  min-width: 0;
  padding: 10px 12px;
  border: 0;
  border-radius: $radius;
  background: none;
  color: var(--nas-foreground);
  text-align: start;

  &:hover:not(:disabled) strong {
    color: $accent;
  }
}

.recent_text {
  min-width: 0;

  strong,
  small {
    @extend %text_ellipsis;
    display: block;
  }

  small {
    @extend %nas_muted_text;
    font-size: 13px;
  }
}

</style>
