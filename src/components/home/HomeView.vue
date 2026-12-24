<script setup lang="ts">

import { NasEmptyState } from '@valeriogc/nas-base-app';
import { useI18n } from '@/i18n';
import type { DocumentError, RecentDocument } from '@/types/documents';

import RecentList from '@/components/home/RecentList.vue';
import documentIcon from '@/assets/icons/document.svg?url';

defineProps<{ recent: RecentDocument[]; busy: boolean; error: DocumentError | null }>();
const emit = defineEmits<{
  choose: [];
  open: [path: string];
  forget: [path: string];
  clear: [];
}>();

const { t } = useI18n();

</script>

<template>
  <section class="home" :class="{ is_empty: recent.length === 0 }" data-testid="home">
    <p v-if="error" class="alert_error" role="alert" data-testid="open_error">
      {{ t.errors[error] }}
    </p>

    <template v-if="recent.length > 0">
      <header class="home_heading">
        <h1>{{ t.title }}</h1>
        <button
          type="button"
          class="app_button app_button--primary"
          :disabled="busy"
          data-testid="open_document"
          @click="emit('choose')"
        >
          {{ t.open }}
        </button>
      </header>
      <RecentList
        :recent="recent"
        :busy="busy"
        @open="emit('open', $event)"
        @forget="emit('forget', $event)"
        @clear="emit('clear')"
      />
    </template>

    <NasEmptyState
      v-else
      :title="t.empty.title"
      :description="t.empty.description"
      :svg="documentIcon"
    >
      <template #actions>
        <button
          type="button"
          class="app_button app_button--primary"
          :disabled="busy"
          data-testid="open_document"
          @click="emit('choose')"
        >
          {{ t.open }}
        </button>
      </template>
    </NasEmptyState>
  </section>
</template>

<style scoped lang="scss">

.home {
  @extend %fx_column;
  flex: 1;
  gap: 20px;
  width: min(100%, 760px);
  min-height: 0;
  margin: 0 auto;
  padding: 32px 24px;
  overflow: auto;

  &.is_empty {
    justify-content: center;
  }
}

.home_heading {
  @extend %fx_between;
  gap: $nas_status_gap;

  h1 {
    margin: 0;
    font-size: 26px;
  }
}

@media (max-width: $nas_mobile_breakpoint) {
  .home {
    gap: 14px;
    padding: 14px 12px;
  }

  .home_heading h1 {
    font-size: 20px;
  }
}

</style>
