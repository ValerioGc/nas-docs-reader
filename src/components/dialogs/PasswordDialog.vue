<script setup lang="ts">

import { onMounted, ref, useTemplateRef } from 'vue';
import { useI18n } from '@/i18n';

import CommonModal from '@/components/common/CommonModal.vue';

/** `wrong` tells that the password just tried does not open the document. */
defineProps<{ wrong: boolean }>();
const emit = defineEmits<{ unlock: [password: string]; cancel: [] }>();

const { t } = useI18n();
const password = ref('');
const field = useTemplateRef<HTMLInputElement>('field');
function unlock() {
  if (password.value) {
    emit('unlock', password.value);
  }
}

onMounted(() => field.value?.focus());

</script>

<template>
  <CommonModal class="password_modal" :title="t.password.title" @close="emit('cancel')">
    <form id="password_form" class="password" @submit.prevent="unlock">
      <label>
        {{ t.password.label }}
        <input
          ref="field"
          v-model="password"
          type="password"
          autocomplete="off"
          data-testid="password"
        />
      </label>
      <p v-if="wrong" class="alert_error" role="alert" data-testid="password_error">
        {{ t.password.wrong }}
      </p>
    </form>
    <template #actions>
      <button type="button" class="app_button" @click="emit('cancel')">{{ t.cancel }}</button>
      <button
        type="submit"
        form="password_form"
        class="app_button app_button--primary"
        :disabled="!password"
        data-testid="unlock"
      >
        {{ t.password.unlock }}
      </button>
    </template>
  </CommonModal>
</template>

<style scoped lang="scss">

.password_modal {
  --nas-modal-height: 300px;
}

.password {
  display: grid;
  gap: 14px;

  label {
    display: grid;
    gap: 6px;
    font-weight: 600;
  }

  input {
    @extend %field_control;
  }
}

</style>
