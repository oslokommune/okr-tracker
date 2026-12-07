<script setup>
import { storeToRefs } from 'pinia';
import { useLocalStorage } from '@vueuse/core';
import '@oslokommune/punkt-elements/dist/pkt-checkbox.js';
import { useAuthStore } from '@/store/auth';
import ItemList from './ItemList.vue';

const { isSuperAdmin } = storeToRefs(useAuthStore());
const showArchived = useLocalStorage('admin-show-archived-items', false);
</script>

<template>
  <div>
    <div class="pkt-grid pkt-grid--full">
      <ItemList
        class="pkt-cell pkt-cell--span12 pkt-cell--span4-tablet-up"
        collection="organizations"
        :include-archived="showArchived"
      />

      <ItemList
        class="pkt-cell pkt-cell--span12 pkt-cell--span4-tablet-up"
        collection="departments"
        :include-archived="showArchived"
      />

      <ItemList
        class="pkt-cell pkt-cell--span12 pkt-cell--span4-tablet-up"
        collection="products"
        :include-archived="showArchived"
      />
    </div>

    <div class="my-size-24">
      <pkt-checkbox
        id="showArchived"
        isSwitch
        :checked="showArchived"
        :label="$t('admin.objects.showArchived')"
        @value-change="showArchived = $event.detail"
      />
    </div>

    <RouterLink
      v-if="isSuperAdmin"
      class="pkt-link pkt-link--icon-right"
      :to="{ name: 'AdminUsage' }"
    >
      <pkt-icon class="pkt-link__icon" name="chevron-right" />
      {{ $t('admin.usage.title') }}
    </RouterLink>
  </div>
</template>
