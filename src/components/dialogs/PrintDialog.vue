<script setup lang="ts">

import { computed, ref } from 'vue';
import { usePrint } from '@/composables/usePrint';
import { useI18n } from '@/i18n';
import type { Pdf } from '@/services/pdf';
import { fill } from '@/utils/text';

import CommonModal from '@/components/common/CommonModal.vue';

const props = defineProps<{ pdf: Pdf }>();
const emit = defineEmits<{ close: [] }>();

const { t } = useI18n();
const { ready, failed, print, stop } = usePrint(props.pdf);

const first = ref(1);
const last = ref(props.pdf.numPages);
const printed = ref(false);

const busy = computed(() => ready.value !== null);
const valid = computed(
  () =>
    Number.isInteger(first.value) &&
    Number.isInteger(last.value) &&
    first.value >= 1 &&
    first.value <= last.value &&
    last.value <= props.pdf.numPages,
);
const total = computed(() => last.value - first.value + 1);

async function start() {
  if (valid.value && !busy.value && (await print(first.value, last.value))) {
    printed.value = true;
  }
}

function close() {
  stop();
  emit('close');
}

</script>

<template>
  <CommonModal class="print_modal" :title="t.print.title" @close="close">
    <form id="print_form" class="print" @submit.prevent="start">
      <div class="print_range">
        <label>
          {{ t.print.from }}
          <input
            v-model.number="first"
            type="number"
            min="1"
            :max="pdf.numPages"
            :disabled="busy"
            data-testid="print_from"
          />
        </label>
        <label>
          {{ t.print.to }}
          <input
            v-model.number="last"
            type="number"
            min="1"
            :max="pdf.numPages"
            :disabled="busy"
            data-testid="print_to"
          />
        </label>
      </div>
      <div v-if="ready !== null" class="print_progress" data-testid="print_progress">
        <output>{{ fill(t.print.progress, { done: ready, total }) }}</output>
        <progress :value="ready" :max="total" :aria-label="t.print.title"></progress>
      </div>
      <p v-else-if="failed" class="alert_error" role="alert">{{ t.print.failed }}</p>
      <p v-else-if="!valid" class="alert_error" role="alert">
        {{ fill(t.print.invalid, { pages: pdf.numPages }) }}
      </p>
    </form>
    <template #actions>
      <button type="button" class="app_button" data-testid="print_cancel" @click="close">
        {{ printed ? t.close : t.cancel }}
      </button>
      <button
        type="submit"
        form="print_form"
        class="app_button app_button--primary"
        :disabled="busy || !valid"
        data-testid="print_start"
      >
        {{ t.print.start }}
      </button>
    </template>
  </CommonModal>
</template>

<style scoped lang="scss">

.print_modal {
  --nas-modal-height: 300px;
}

.print {
  display: grid;
  gap: 16px;
}

.print_range {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;

  label {
    display: grid;
    gap: 6px;
    font-weight: 600;
  }

  input {
    @extend %field_control;
  }
}

.print_progress {
  display: grid;
  gap: 8px;

  progress {
    width: 100%;
    accent-color: $accent;
  }
}

</style>
