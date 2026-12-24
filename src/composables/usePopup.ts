import { onBeforeUnmount, onMounted, ref } from 'vue';

/** A popup that closes on a click outside it, and gives the focus back to its trigger on request. */
export function usePopup() {
  const expanded = ref(false);
  const root = ref<HTMLElement | null>(null);
  const trigger = ref<HTMLButtonElement | null>(null);

  function close(restoreFocus = false) {
    expanded.value = false;
    if (restoreFocus) {
      trigger.value?.focus();
    }
  }

  function outside(event: PointerEvent) {
    if (event.target instanceof Node && !root.value?.contains(event.target)) {
      close();
    }
  }

  onMounted(() => document.addEventListener('pointerdown', outside));
  onBeforeUnmount(() => document.removeEventListener('pointerdown', outside));
  return { expanded, root, trigger, close };
}
