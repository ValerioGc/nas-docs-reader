import { mount } from '@vue/test-utils';
import { expect, it } from 'vitest';
import { defineComponent, h, nextTick } from 'vue';
import { useMobileViewport } from '@/composables/useMobileViewport';
import { setMobile } from '@tests/component/helpers/viewport';

it('follows the width of the window', async () => {
  setMobile(false);
  const wrapper = mount(
    defineComponent({
      setup() {
        const { isMobile } = useMobileViewport();
        return () => h('span', String(isMobile.value));
      },
    }),
  );
  expect(wrapper.text()).toBe('false');
  setMobile(true);
  await nextTick();
  expect(wrapper.text()).toBe('true');
  wrapper.unmount();
  setMobile(false);
});
