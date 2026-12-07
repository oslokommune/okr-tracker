<script setup>
import { computed, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { useI18n } from 'vue-i18n';
import { addMonths } from 'date-fns';
import { useLocalStorage } from '@vueuse/core';
import { collection, getDocs, query, where } from 'firebase/firestore';
import '@oslokommune/punkt-elements/dist/pkt-checkbox.js';
import '@oslokommune/punkt-elements/dist/pkt-loader.js';
import { db } from '@/config/firebaseConfig';
import { useAdminStore } from '@/store/admin';

const { locale } = useI18n();
const { organizations, departments, products } = storeToRefs(useAdminStore());

const types = [
  { type: 'organizations', icon: 'organization', items: organizations },
  { type: 'departments', icon: 'district', items: departments },
  { type: 'products', icon: 'house-heart', items: products },
];

const thisYear = new Date().getFullYear();
const year = ref(thisYear);
const hideInactive = useLocalStorage('admin-usage-hide-inactive', false);

// The months to report on, up to and including the current one.
const months = computed(() =>
  Array.from(
    { length: year.value === thisYear ? new Date().getMonth() + 1 : 12 },
    (_, month) => new Date(year.value, month)
  )
);

// The date range, parent and contributors of every non-archived objective.
const objectives = ref(null);

Promise.all(
  [
    query(collection(db, 'objectives'), where('archived', '==', false)),
    collection(db, 'periods'),
    collection(db, 'objectiveContributors'),
  ].map((source) => getDocs(source).then((snapshot) => snapshot.docs))
).then(([objectiveDocs, periodDocs, contributorDocs]) => {
  const periods = new Map(periodDocs.map((d) => [d.ref.path, d.data()]));
  const contributors = new Map();

  contributorDocs.forEach((d) => {
    const { objective, item } = d.data();
    contributors.set(objective?.path, [
      ...(contributors.get(objective?.path) || []),
      item?.path,
    ]);
  });

  objectives.value = objectiveDocs.flatMap((d) => {
    const objective = d.data();
    // Older objectives get their dates from a period.
    const { startDate, endDate } =
      objective.startDate && objective.endDate
        ? objective
        : periods.get(objective.period?.path) || {};

    return startDate && endDate
      ? {
          start: startDate.toDate(),
          end: endDate.toDate(),
          parent: objective.parent?.path,
          contributors: contributors.get(d.ref.path) || [],
        }
      : [];
  });
});

const years = computed(() => {
  const first = Math.min(...objectives.value.map((o) => o.start.getFullYear()), thisYear);
  return Array.from({ length: thisYear - first + 1 }, (_, i) => thisYear - i);
});

// One row per item with its number of objectives per month, including those of
// its descendants. Each item is followed by its descendants.
const rows = computed(() => {
  // Items get their slug shortly after they are created.
  const items = types.flatMap(({ type, icon, items: list }, level) =>
    list.value
      .filter((item) => !item.archived && item.slug)
      .map((item) => ({ item, path: `${type}/${item.id}`, icon, level }))
  );

  // Follows the direct parent, as a moved product keeps the organization it
  // was created in.
  const parentOf = ({ item }) => item.department || item.organization;

  // An item's own objectives and those of its parent that it contributes to.
  const objectivesOf = (i) =>
    objectives.value.filter(
      (o) =>
        o.parent === i.path ||
        (o.parent === parentOf(i) && o.contributors.includes(i.path))
    );

  // The rows of the items below `parent`, in the name order of the store. This
  // leaves out items below an archived parent.
  const rowsBelow = (parent) =>
    items
      .filter((i) => parentOf(i) === parent)
      .flatMap((i) => {
        const descendants = rowsBelow(i.path);
        const itemObjectives = new Set([
          ...objectivesOf(i),
          ...descendants.flatMap((row) => [...row.objectives]),
        ]);
        const counts = months.value.map((month) => {
          const nextMonth = addMonths(month, 1);
          return [...itemObjectives].filter((o) => o.start < nextMonth && o.end >= month)
            .length;
        });
        const activeMonths = counts.filter(Boolean).length;

        return [
          { ...i, objectives: itemObjectives, counts, activeMonths },
          ...descendants,
        ];
      });

  // Organizations have no parent.
  return rowsBelow(undefined);
});

const visibleRows = computed(() =>
  rows.value.filter((row) => !hideInactive.value || row.activeMonths)
);

// The number of active items of each type per month.
const summary = computed(() =>
  types.map(({ type }, level) => {
    const typeRows = rows.value.filter((row) => row.level === level);

    return {
      type,
      counts: months.value.map((_, i) => typeRows.filter((row) => row.counts[i]).length),
      active: typeRows.filter((row) => row.activeMonths).length,
      total: typeRows.length,
    };
  })
);
</script>

<template>
  <PageLayout>
    <RouterLink :to="{ name: 'Admin' }" class="pkt-link pkt-link--icon-left">
      <pkt-icon class="pkt-link__icon" name="chevron-left" />
      {{ $t('general.admin') }}
    </RouterLink>
    <h1 class="title-1">{{ $t('admin.usage.title') }}</h1>
    <p>{{ $t('admin.usage.description') }}</p>

    <div v-if="!objectives" class="usage__loading">
      <pkt-loader
        :message="$t('general.loading')"
        size="large"
        variant="blue"
        :delay="500"
        inline
      />
    </div>

    <template v-else>
      <div class="usage__filters">
        <label>
          {{ $t('admin.usage.year') }}
          <select v-model.number="year" class="pkt-input">
            <option v-for="y in years" :key="y">{{ y }}</option>
          </select>
        </label>

        <pkt-checkbox
          id="hideInactive"
          isSwitch
          :checked="hideInactive"
          :label="$t('admin.usage.hideInactive')"
          @value-change="hideInactive = $event.detail"
        />
      </div>

      <div class="usage__table">
        <table class="table">
          <thead>
            <tr>
              <th></th>
              <th v-for="month in months" :key="month.getMonth()">
                {{ month.toLocaleDateString(locale, { month: 'short' }) }}
              </th>
              <th>{{ $t('admin.usage.active') }}</th>
            </tr>
          </thead>

          <tbody>
            <tr>
              <th class="usage__group" :colspan="months.length + 2">
                {{ $t('admin.usage.activeItems') }}
              </th>
            </tr>
            <tr v-for="{ type, counts, active, total } in summary" :key="type">
              <th>{{ $t(`general.${type}`) }}</th>
              <td v-for="(count, i) in counts" :key="i">{{ count }}</td>
              <td>{{ active }}/{{ total }}</td>
            </tr>
          </tbody>

          <tbody>
            <tr>
              <th class="usage__group" :colspan="months.length + 2">
                {{ $t('admin.usage.objectives') }}
              </th>
            </tr>
            <tr v-for="row in visibleRows" :key="row.path">
              <th :class="`usage__item usage__item--level-${row.level}`">
                <pkt-icon :name="row.icon" />
                <RouterLink :to="{ name: 'ItemHome', params: { slug: row.item.slug } }">
                  {{ row.item.name }}
                </RouterLink>
              </th>
              <td
                v-for="(count, i) in row.counts"
                :key="i"
                :class="{ 'usage__cell--active': count }"
              >
                {{ count || '' }}
              </td>
              <td>{{ row.activeMonths }}/{{ months.length }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </PageLayout>
</template>

<style lang="scss" scoped>
.usage {
  &__loading {
    padding: 4rem 0;
    text-align: center;
  }

  &__filters {
    display: flex;
    flex-wrap: wrap;
    gap: 1rem 2rem;
    align-items: center;
    margin-top: 1.5rem;

    label {
      display: flex;
      gap: 0.5rem;
      align-items: center;
    }

    select {
      width: auto;
    }
  }

  &__table {
    overflow-x: auto;

    th,
    td {
      height: 2.5rem;
      white-space: nowrap;
    }

    td,
    thead th {
      width: 3.5rem;
      text-align: center;
    }
  }

  &__group {
    padding-top: 1.5rem;
    font-weight: 600;
    border-top: none;
  }

  &__item {
    .pkt-icon {
      height: 1rem;
      margin-right: 0.5rem;
      vertical-align: middle;
    }

    &--level-1 {
      padding-left: 2rem;
    }

    &--level-2 {
      padding-left: 3.5rem;
    }
  }

  &__cell--active {
    background: var(--pkt-color-surface-default-light-blue);
    border-right: 2px solid var(--pkt-color-background-default);
  }
}
</style>
