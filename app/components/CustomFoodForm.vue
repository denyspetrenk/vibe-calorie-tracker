<script setup lang="ts">
import { Star, ChevronDown, Save, Trash2, Check } from '@lucide/vue'
import type { Food, FoodUnits } from '~~/shared/types'
import { NUTRIENTS, NUTRIENT_MAP, nutrientLabel, MICRO_NUTRIENTS } from '~~/shared/nutrients'
import type { NutrientDef } from '~~/shared/nutrients'

const props = defineProps<{ food?: Food | null; initialName?: string }>()
const emit = defineEmits<{ saved: [food: Food, created: boolean]; deleted: []; cancel: [] }>()

const { t, locale } = useI18n()
const toast = useToast()

const isEdit = computed(() => !!props.food?.id)
const name = ref('')
const brand = ref('')
const servingG = ref('100')
const unitForm = reactive<Record<'piece' | 'cup' | 'tbsp' | 'tsp', string>>({ piece: '', cup: '', tbsp: '', tsp: '' })
const favorite = ref(false)
const per100 = reactive<Record<string, string>>({})
const showMore = ref(false)
const showUnits = ref(false)
const saving = ref(false)
const deleting = ref(false)
const confirmDelete = ref(false)
const error = ref('')

function init() {
  const f = props.food
  name.value = f?.name || props.initialName || ''
  brand.value = f?.brand || ''
  servingG.value = String(f?.servingG ?? 100)
  const u: FoodUnits = f?.units || {}
  unitForm.piece = u.piece ? String(u.piece) : ''
  unitForm.cup = u.cup ? String(u.cup) : ''
  unitForm.tbsp = u.tbsp ? String(u.tbsp) : ''
  unitForm.tsp = u.tsp ? String(u.tsp) : ''
  favorite.value = !!f?.favorite
  for (const n of NUTRIENTS) {
    const v = f?.per100?.[n.key]
    per100[n.key] = v ? String(v) : ''
  }
  error.value = ''
  confirmDelete.value = false
  // Open "more" automatically if any micro nutrient has data
  showMore.value = MICRO_NUTRIENTS.some((n) => n.key !== 'fiber' && n.key !== 'sugar' && n.key !== 'saturatedFat' && (f?.per100?.[n.key] || 0) !== 0)
}

watch(() => props.food?.id, init, { immediate: true })
watch(() => props.initialName, (v) => { if (!props.food && v && !name.value) name.value = v })

const primary: NutrientDef[] = ['calories', 'protein', 'carbs', 'fat', 'fiber', 'sugar']
  .map((k) => NUTRIENT_MAP[k]!).filter(Boolean)

const unitFields = computed<Array<{ key: 'piece' | 'cup' | 'tbsp' | 'tsp'; label: string }>>(() => [
  { key: 'piece', label: t('pieceGrams') },
  { key: 'cup', label: t('cupGrams') },
  { key: 'tbsp', label: t('tbspGrams') },
  { key: 'tsp', label: t('tspGrams') },
])

const moreGroups = computed(() => {
  const keys = ['saturatedFat', 'cholesterol', 'sodium', 'choline']
  const other = keys.map((k) => NUTRIENT_MAP[k]!).filter(Boolean)
  return [
    { key: 'vitamins', title: t('vitamins'), items: NUTRIENTS.filter((n) => n.category === 'vitamin') },
    { key: 'minerals', title: t('minerals'), items: NUTRIENTS.filter((n) => n.category === 'mineral') },
    { key: 'other', title: t('otherNutrients'), items: other },
  ]
})

function num(v: string): number {
  const n = Number(v)
  return Number.isFinite(n) && n > 0 ? Math.round(n * 10000) / 10000 : 0
}

function buildUnits(): FoodUnits {
  const u: FoodUnits = {}
  if (num(unitForm.piece)) u.piece = num(unitForm.piece)
  if (num(unitForm.cup)) u.cup = num(unitForm.cup)
  if (num(unitForm.tbsp)) u.tbsp = num(unitForm.tbsp)
  if (num(unitForm.tsp)) u.tsp = num(unitForm.tsp)
  return u
}

async function save() {
  error.value = ''
  if (!name.value.trim()) { error.value = t('nameRequired'); return }
  if (per100.calories === '' || !Number.isFinite(Number(per100.calories))) { error.value = t('caloriesRequired'); return }
  if (saving.value) return
  saving.value = true
  try {
    const nutrients: Record<string, number> = {}
    for (const n of NUTRIENTS) {
      const v = num(per100[n.key] || '')
      if (v) nutrients[n.key] = v
    }
    const body = {
      name: name.value.trim(),
      brand: brand.value.trim() || null,
      per100: nutrients,
      servingG: num(servingG.value) || 100,
      units: buildUnits(),
      favorite: favorite.value,
    }
    const res = isEdit.value
      ? await $fetch<{ food: Food }>(`/api/foods/${props.food!.id}`, { method: 'PATCH', body })
      : await $fetch<{ food: Food }>('/api/foods', { method: 'POST', body })
    toast.success(t('foodSaved'))
    emit('saved', res.food, !isEdit.value)
  } catch (err) {
    error.value = apiErrorMessage(err, t('error'))
  } finally {
    saving.value = false
  }
}

async function removeFood() {
  if (!isEdit.value || deleting.value) return
  if (!confirmDelete.value) { confirmDelete.value = true; return }
  deleting.value = true
  try {
    await $fetch(`/api/foods/${props.food!.id}`, { method: 'DELETE' })
    toast.success(t('foodDeleted'))
    emit('deleted')
  } catch (err) {
    error.value = apiErrorMessage(err, t('error'))
  } finally {
    deleting.value = false
  }
}
</script>

<template>
  <form class="space-y-5" @submit.prevent="save">
    <div class="flex items-center justify-between gap-3">
      <h3 class="font-serif text-xl">{{ isEdit ? t('editCustomFood') : t('newCustomFood') }}</h3>
      <button
        type="button"
        class="chip"
        :class="favorite ? 'active' : ''"
        :aria-pressed="favorite"
        @click="favorite = !favorite"
      >
        <Star class="size-3.5" :fill="favorite ? 'currentColor' : 'none'" />
        {{ favorite ? t('favoriteRemove') : t('favoriteAdd') }}
      </button>
    </div>

    <div class="space-y-3">
      <div>
        <label class="label" for="cf-name">{{ t('foodName') }} *</label>
        <input id="cf-name" v-model="name" class="field" type="text" maxlength="120" :placeholder="t('namePlaceholder')" required>
      </div>
      <div class="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-3">
        <div class="min-w-0">
          <label class="label" for="cf-brand">{{ t('brand') }}</label>
          <input id="cf-brand" v-model="brand" class="field" type="text" maxlength="80" :placeholder="t('brandPlaceholder')">
        </div>
        <div class="min-w-0">
          <label class="label" for="cf-serving">{{ t('servingSizeGrams') }}</label>
          <div class="relative">
            <input id="cf-serving" v-model="servingG" class="field num pr-9" type="number" inputmode="decimal" step="any" min="0.1">
            <span class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-white/40">{{ t('gramsShort') }}</span>
          </div>
        </div>
      </div>
    </div>

    <div class="glass-soft p-4">
      <h4 class="label !mb-3">{{ t('per100Title') }}</h4>
      <div class="space-y-3">
        <div v-for="def in primary" :key="def.key" class="flex items-center gap-3">
          <label :for="`cf-${def.key}`" class="min-w-0 flex-1 text-sm text-white/75">
            {{ nutrientLabel(def, locale) }}<span v-if="def.key === 'calories'" class="text-[var(--accent)]"> *</span>
          </label>
          <div class="relative w-32">
            <input
              :id="`cf-${def.key}`"
              v-model="per100[def.key]"
              class="field num !py-2 pr-11 text-right"
              type="number"
              inputmode="decimal"
              step="any"
              min="0"
              placeholder="0"
              :required="def.key === 'calories'"
            >
            <span class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-white/40">{{ def.unit }}</span>
          </div>
        </div>
      </div>
    </div>

    <div class="glass-soft overflow-hidden">
      <button type="button" class="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-sm font-medium" @click="showMore = !showMore">
        <span>{{ t('moreNutrients') }}</span>
        <ChevronDown class="size-4 text-white/50 transition-transform" :class="showMore ? 'rotate-180' : ''" />
      </button>
      <div v-if="showMore" class="border-t border-white/8 px-4 pb-4 pt-3">
        <p class="mb-3 text-xs text-white/40">{{ t('moreNutrientsHint') }}</p>
        <div class="space-y-4">
          <div v-for="group in moreGroups" :key="group.key">
            <p class="mb-2 text-xs font-medium text-white/55">{{ group.title }}</p>
            <div class="grid grid-cols-1 gap-x-5 sm:grid-cols-2">
              <div v-for="def in group.items" :key="def.key" class="flex items-center gap-2 py-1">
                <label :for="`cf-${def.key}`" class="min-w-0 flex-1 truncate text-[13px] text-white/65">{{ nutrientLabel(def, locale) }}</label>
                <div class="relative w-24 shrink-0">
                  <input
                    :id="`cf-${def.key}`"
                    v-model="per100[def.key]"
                    class="field num !px-2 !py-1.5 pr-8 text-right text-[13px]"
                    type="number"
                    inputmode="decimal"
                    step="any"
                    min="0"
                    placeholder="0"
                  >
                  <span class="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-white/35">{{ def.unit }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="glass-soft overflow-hidden">
      <button type="button" class="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-sm font-medium" @click="showUnits = !showUnits">
        <span>{{ t('editUnits') }}</span>
        <ChevronDown class="size-4 text-white/50 transition-transform" :class="showUnits ? 'rotate-180' : ''" />
      </button>
      <div v-if="showUnits" class="border-t border-white/8 px-4 pb-4 pt-3">
        <p class="mb-3 text-xs text-white/40">{{ t('unitWeightsHint') }}</p>
        <div class="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-3">
          <div v-for="u in unitFields" :key="u.key" class="min-w-0">
            <label class="label !mb-1 !text-[10px]" :for="`cf-unit-${u.key}`">{{ u.label }}</label>
            <div class="relative">
              <input :id="`cf-unit-${u.key}`" v-model="unitForm[u.key]" class="field num !py-2 pr-8" type="number" inputmode="decimal" step="any" min="0" placeholder="—">
              <span class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-white/40">{{ t('gramsShort') }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div v-if="error" class="rounded-xl border border-[rgba(255,138,122,0.3)] bg-[rgba(255,138,122,0.1)] px-3 py-2.5 text-sm text-[#ffc4b8]">
      {{ error }}
    </div>

    <div class="flex flex-wrap items-center gap-2">
      <button type="button" class="btn btn-ghost" @click="emit('cancel')">{{ t('cancel') }}</button>
      <button
        v-if="isEdit"
        type="button"
        class="btn btn-danger"
        :class="confirmDelete ? '!bg-[rgba(255,138,122,0.25)]' : ''"
        :disabled="deleting"
        @click="removeFood"
      >
        <Check v-if="confirmDelete" class="size-4" /><Trash2 v-else class="size-4" />
        {{ confirmDelete ? t('delete') : '' }}
      </button>
      <button type="submit" class="btn btn-primary ml-auto" :disabled="saving">
        <Save class="size-4" />{{ saving ? t('saving') : t('saveFood') }}
      </button>
    </div>
  </form>
</template>
