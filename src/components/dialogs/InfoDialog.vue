<script setup lang="ts">

import { computed, onMounted, ref } from 'vue';
import { formatBytes, NasLoading } from '@valeriogc/nas-base-app';
import { useI18n } from '@/i18n';
import { readDetails, type Pdf } from '@/services/pdf';
import type { DocumentDetails, Permission } from '@/types/documents';
import { folderLabel, nameOf } from '@/utils/paths';

import CommonModal from '@/components/common/CommonModal.vue';

const MM_PER_POINT = 25.4 / 72;

const props = defineProps<{ pdf: Pdf; path: string }>();
const emit = defineEmits<{ close: [] }>();

const { locale, t } = useI18n();
const details = ref<DocumentDetails | null>(null);
const failed = ref(false);

const date = (value: Date | null) =>
  value?.toLocaleString(locale.value, { dateStyle: 'medium', timeStyle: 'short' }) ?? null;

/** Label and value of what is known. */
const rows = computed(() => {
  const read = details.value;
  if (!read) {
    return [];
  }
  const labels = t.value.info;
  const side = (points: number) => Math.round(points * MM_PER_POINT).toLocaleString(locale.value);
  return [
    [labels.name, nameOf(props.path)],
    [labels.folder, folderLabel(props.path)],
    [labels.size, read.bytes === null ? null : formatBytes(read.bytes, locale.value)],
    [labels.pages, read.pages.toLocaleString(locale.value)],
    [labels.format, `${side(read.width)} × ${side(read.height)} mm`],
    [labels.version, read.version],
    [labels.title, read.title],
    [labels.author, read.author],
    [labels.subject, read.subject],
    [labels.creator, read.creator],
    [labels.producer, read.producer],
    [labels.created, date(read.created)],
    [labels.modified, date(read.modified)],
    [labels.protection, read.permissions ? labels.protected : labels.unprotected],
  ].filter((row): row is [string, string] => Boolean(row[1]));
});
const permissions = computed(
  () => Object.entries(details.value?.permissions ?? {}) as [Permission, boolean][],
);

onMounted(async () => {
  try {
    details.value = await readDetails(props.pdf);
  } catch {
    failed.value = true;
  }
});

</script>

<template>
  <CommonModal :title="t.info.heading" @close="emit('close')">
    <p v-if="failed" class="alert_error" role="alert">{{ t.errors.failed }}</p>
    <NasLoading v-else-if="!details" :label="t.loading" />
    <template v-else>
      <dl class="info nas_selectable" data-testid="document_info">
        <div v-for="[label, value] in rows" :key="label">
          <dt>{{ label }}</dt>
          <dd>{{ value }}</dd>
        </div>
      </dl>
      <template v-if="permissions.length > 0">
        <h3>{{ t.info.permissions }}</h3>
        <dl class="info" data-testid="document_permissions">
          <div v-for="[permission, allowed] in permissions" :key="permission">
            <dt>{{ t.permissions[permission] }}</dt>
            <dd>{{ allowed ? t.info.allowed : t.info.denied }}</dd>
          </div>
        </dl>
      </template>
    </template>
  </CommonModal>
</template>

<style scoped lang="scss">

.info {
  margin: 0;

  > div {
    display: grid;
    grid-template-columns: minmax(0, 150px) minmax(0, 1fr);
    gap: 12px;
    padding: 8px 0;

    & + div {
      border-top: 1px solid var(--nas-border);
    }
  }

  dt {
    @extend %nas_muted_text;
  }

  dd {
    margin: 0;
    overflow-wrap: anywhere;
  }
}

h3 {
  margin: 20px 0 4px;
  font-size: 15px;
}

</style>
