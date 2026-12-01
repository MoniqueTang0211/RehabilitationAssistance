<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import QuoteCard from '../components/QuoteCard.vue'
import AppIcon from '../components/AppIcon.vue'
import { getTodayQuote } from '../api/quote'
import { getMoodHistory, getRecentMoods, getTodayMood, saveTodayMood } from '../api/mood'
import { showToast } from '../utils/toast'

// ===== 今日金句 =====
const quote = ref(null)
const loading = ref(true)
const errorMessage = ref('')

async function loadTodayQuote() {
  loading.value = true
  errorMessage.value = ''

  try {
    quote.value = await getTodayQuote()
  } catch (error) {
    errorMessage.value = error.message || '暂时无法获取金句，请稍后重试'
  } finally {
    loading.value = false
  }
}

// ===== 今日心情打卡（保存到后端账号下，按日期区分）=====
const moods = [
  {
    id: 'great',
    label: '很好',
    emoji: '😊',
    color: '#4f9b70',
    // 大笑脸 + 弯弯的笑眼
    face: '<circle cx="12" cy="12" r="9"/><path d="M7.6 13.1c1 2.8 2.7 4.2 4.4 4.2s3.4-1.4 4.4-4.2"/><path d="M8.1 9.3c.5-.8 1.2-1.2 1.9-1.2s1.4.4 1.9 1.2"/><path d="M12.1 9.3c.5-.8 1.2-1.2 1.9-1.2s1.4.4 1.9 1.2"/>'
  },
  {
    id: 'good',
    label: '还不错',
    emoji: '🙂',
    color: '#75a86a',
    // 浅笑 + 圆点眼
    face: '<circle cx="12" cy="12" r="9"/><path d="M8.5 13.6c1 1.5 2.2 2.2 3.5 2.2s2.5-.7 3.5-2.2"/><path d="M9 9.5v.01"/><path d="M15 9.5v.01"/>'
  },
  {
    id: 'normal',
    label: '一般',
    emoji: '😐',
    color: '#d1a34f',
    // 一条横线的嘴 + 圆点眼
    face: '<circle cx="12" cy="12" r="9"/><path d="M8.5 15h7"/><path d="M9 9.5v.01"/><path d="M15 9.5v.01"/>'
  },
  {
    id: 'tired',
    label: '有点累',
    emoji: '😮‍💨',
    color: '#c78d57',
    // 闭上的眼睛 + 波浪嘴
    face: '<circle cx="12" cy="12" r="9"/><path d="M8.3 9.6h2.4"/><path d="M13.3 9.6h2.4"/><path d="M8.5 15.4c1-.9 2.2-.9 3.5 0 1.3.9 2.5.9 3.5 0"/>'
  },
  {
    id: 'unwell',
    label: '不舒服',
    emoji: '😣',
    color: '#b96868',
    // 打叉的眼睛 + 下撇的嘴
    face: '<circle cx="12" cy="12" r="9"/><path d="M8.1 8.9l2.1 2.1"/><path d="M10.2 8.9l-2.1 2.1"/><path d="M13.8 8.9l2.1 2.1"/><path d="M15.9 8.9l-2.1 2.1"/><path d="M8.5 16.3c1-1.8 2.2-2.7 3.5-2.7s2.5.9 3.5 2.7"/>'
  }
]

const selectedMood = ref('')

const moodWeek = ref([])
const historyOpen = ref(false)
const historyLoading = ref(false)
const historyLoaded = ref(false)
const historyError = ref('')
const historyRecords = ref([])
const selectedHistoryDate = ref('')

function localDateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

async function loadMoodWeek() {
  try {
    const records = await getRecentMoods()
    const byDate = {}
    for (const record of records) byDate[record.date] = record
    const now = new Date()
    const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7))
    moodWeek.value = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + index)
      const key = localDateKey(date)
      const record = byDate[key]
      return {
        key,
        label: ['周一', '周二', '周三', '周四', '周五', '周六', '周日'][index],
        mood: record?.mood || '',
        note: Boolean(record?.note),
        today: key === localDateKey(now)
      }
    })
  } catch {
    moodWeek.value = []
  }
}

function moodLabel(id) {
  return moods.find((mood) => mood.id === id)?.label || '自定义心情'
}

async function loadMoodHistory() {
  if (historyLoaded.value || historyLoading.value) return
  historyLoading.value = true
  historyError.value = ''
  try {
    historyRecords.value = await getMoodHistory()
    historyLoaded.value = true
  } catch (error) {
    historyError.value = error.message || '心情历史暂时无法加载'
    showToast(historyError.value)
  } finally {
    historyLoading.value = false
  }
}

async function toggleMoodHistory() {
  historyOpen.value = !historyOpen.value
  if (historyOpen.value) await loadMoodHistory()
}

async function selectMoodHistory(date) {
  await loadMoodHistory()
  historyOpen.value = true
  selectedHistoryDate.value = date
}

const selectedHistory = computed(() =>
  historyRecords.value.find((record) => record.date === selectedHistoryDate.value) || null
)

// 保存心情到服务端（重复保存为更新，mood 与 note 互不覆盖）
async function saveMood(payload, successText) {
  try {
    const record = await saveTodayMood(payload)
    selectedMood.value = record.mood || ''
    await loadMoodWeek()
    showToast(successText)
  } catch (error) {
    showToast(error.message || '保存失败，请稍后再试')
  }
}

function pickMood(mood) {
  if (mood.id === selectedMood.value) return
  saveMood({ mood: mood.id }, `已记录：今天心情${mood.label}`)
}

// 自定义心情：用自己的话记录，同样保存到服务端
const moodNote = ref('')

function saveNote() {
  const text = moodNote.value.trim()
  if (!text) {
    showToast('请先写下现在的心情')
    return
  }
  saveMood({ note: text }, '心情已记下，愿你今天顺心。')
}

// 进入页面时恢复今日已保存的心情
async function loadTodayMood() {
  try {
    const record = await getTodayMood()
    if (record) {
      selectedMood.value = record.mood || ''
      moodNote.value = record.note || ''
    }
  } catch {
    // 加载失败不阻塞页面，保存时会再提示
  }
}

// ===== 1 分钟放松呼吸：吸气 4 秒 → 屏住 2 秒 → 呼气 6 秒，共 5 轮 =====
const phases = [
  { label: '慢慢吸气', seconds: 4 },
  { label: '轻轻屏住', seconds: 2 },
  { label: '缓缓呼气', seconds: 6 }
]
const CYCLE_SECONDS = 12
const TOTAL_SECONDS = 60

const breathing = ref(false)
const phaseIndex = ref(0)
const breathLeft = ref(TOTAL_SECONDS)
let breathTimer = null

function updatePhase(remaining) {
  const pos = (TOTAL_SECONDS - remaining) % CYCLE_SECONDS
  phaseIndex.value = pos < 4 ? 0 : pos < 6 ? 1 : 2
}

function toggleBreathing() {
  if (breathing.value) {
    stopBreathing()
    return
  }
  breathing.value = true
  breathLeft.value = TOTAL_SECONDS
  phaseIndex.value = 0
  breathTimer = setInterval(() => {
    breathLeft.value -= 1
    updatePhase(breathLeft.value)
    if (breathLeft.value <= 0) {
      stopBreathing()
      showToast('练习完成，今天也要好好照顾自己。')
    }
  }, 1000)
}

function stopBreathing() {
  clearInterval(breathTimer)
  breathTimer = null
  breathing.value = false
  phaseIndex.value = 0
  breathLeft.value = TOTAL_SECONDS
}

// ===== 每日关怀小贴士 =====
const tips = [
  { icon: 'sun', title: '晒晒太阳', text: '天气好的时候到窗边坐一会儿，晒 15 分钟太阳，心情也会跟着明朗起来。' },
  { icon: 'heart', title: '慢慢来，不用急', text: '康复是每天进步一点点，累了就休息一会儿，不和自己较劲。' },
  { icon: 'phone', title: '和家人聊聊天', text: '给家人打个电话，说说今天的小进步，被听见也是一种力量。' }
]

onMounted(() => {
  loadTodayQuote()
  loadTodayMood()
  loadMoodWeek()
})
onBeforeUnmount(stopBreathing)
</script>

<template>
  <main class="page-with-tab">
    <h1 class="page-title"><AppIcon name="sun" :size="32" />心理关怀</h1>

    <div v-if="loading" class="quote-status card" role="status">正在准备今日金句…</div>
    <div v-else-if="errorMessage" class="quote-status card error-message" role="alert">
      <p>{{ errorMessage }}</p>
      <button class="btn-primary retry-button" type="button" @click="loadTodayQuote">重试</button>
    </div>
    <QuoteCard v-else :quote="quote" />

    <section class="section" aria-labelledby="mood-title">
      <h2 id="mood-title" class="section-title">
        <AppIcon name="heart" :size="26" />今日心情
      </h2>
      <div class="card">
        <div class="mood-list" role="group" aria-label="选择今天的心情">
          <button
            v-for="mood in moods"
            :key="mood.id"
            class="mood-button"
            :class="{ active: selectedMood === mood.id }"
            type="button"
            :aria-pressed="selectedMood === mood.id"
            @click="pickMood(mood)"
          >
            <span class="mood-emoji" aria-hidden="true">{{ mood.emoji }}</span>
            <span class="mood-label">{{ mood.label }}</span>
          </button>
        </div>

        <div class="custom-mood">
          <label for="mood-note" class="custom-mood-label">今日心情记录</label>
          <textarea
            id="mood-note"
            v-model="moodNote"
            class="custom-mood-input"
            rows="3"
            maxlength="50"
            placeholder="写下今天的心情或小进步"
          />
          <button class="btn-save-note" type="button" @click="saveNote">保存记录</button>
        </div>
      </div>
    </section>

    <section class="mood-heat" aria-label="本周心情热度">
      <div class="heat-head">
        <h2>本周心情热度</h2>
        <span>{{ moodWeek.filter((day) => day.mood).length }} 天已记录</span>
      </div>
      <div class="heat-grid">
        <button
          v-for="day in moodWeek"
          :key="day.key"
          class="heat-day"
          :class="[day.mood ? `heat-${day.mood}` : '', { today: day.today, diary: day.note }]"
          type="button"
          :aria-label="`${day.key} ${day.mood ? moodLabel(day.mood) : '未记录'}${day.note ? '，有日记' : ''}`"
          @click="selectMoodHistory(day.key)"
        >
          <span class="heat-cell">
            <AppIcon v-if="day.mood" name="heart" :size="18" />
          </span>
          <span>{{ day.label }}</span>
        </button>
      </div>
      <p class="heat-legend">深色心情更好 · 金色有日记</p>
      <button class="history-toggle" type="button" :aria-expanded="historyOpen" @click="toggleMoodHistory">
        {{ historyOpen ? '收起历史' : '查看心情日记' }}
        <AppIcon :name="historyOpen ? 'chevron-up' : 'chevron-down'" :size="20" />
      </button>
      <div v-if="historyOpen" class="mood-history">
        <p v-if="historyLoading" class="history-message">正在加载…</p>
        <p v-else-if="historyError" class="history-message error-message">{{ historyError }}</p>
        <p v-else-if="historyRecords.length === 0" class="history-message">还没有心情记录。</p>
        <template v-else>
          <button
            v-for="record in historyRecords"
            :key="record.date"
            class="history-record"
            :class="{ selected: selectedHistoryDate === record.date, diary: record.note }"
            type="button"
            @click="selectedHistoryDate = selectedHistoryDate === record.date ? '' : record.date"
          >
            <span class="history-mood-dot" :class="record.note ? 'diary' : `heat-${record.mood || 'empty'}`" />
            <span class="history-record-date">{{ record.date }}</span>
            <span class="history-record-label">{{ moodLabel(record.mood) }}</span>
            <AppIcon v-if="record.note" name="book" :size="18" />
          </button>
          <article v-if="selectedHistory" class="history-detail">
            <strong>{{ selectedHistory.date }} · {{ moodLabel(selectedHistory.mood) }}</strong>
            <p v-if="selectedHistory.note">{{ selectedHistory.note }}</p>
            <p v-else class="history-no-note">这天没有写日记。</p>
          </article>
        </template>
      </div>
    </section>

    <section class="section" aria-labelledby="breath-title">
      <h2 id="breath-title" class="section-title">
        <AppIcon name="activity" :size="26" />放松呼吸
      </h2>
      <div class="card breath-card">
        <div class="breath-circle" :class="breathing ? `phase-${phaseIndex}` : 'idle'">
          <span>{{ breathing ? phases[phaseIndex].label : '准备好了吗' }}</span>
        </div>
        <p class="breath-hint" aria-live="polite">
          {{
            breathing
              ? `跟着圆圈慢慢呼吸，剩余 ${breathLeft} 秒`
              : '吸气 4 秒、屏住 2 秒、呼气 6 秒，做 1 分钟，身心都会松下来。'
          }}
        </p>
        <button class="btn-primary" type="button" @click="toggleBreathing">
          {{ breathing ? '停止练习' : '开始放松（1 分钟）' }}
        </button>
      </div>
    </section>

    <section class="section" aria-labelledby="tips-title">
      <h2 id="tips-title" class="section-title">
        <AppIcon name="sun" :size="26" />每日关怀
      </h2>
      <ul class="tip-list">
        <li v-for="tip in tips" :key="tip.title" class="card tip-card">
          <div class="tip-icon"><AppIcon :name="tip.icon" :size="28" /></div>
          <div>
            <h3 class="tip-title">{{ tip.title }}</h3>
            <p class="tip-text">{{ tip.text }}</p>
          </div>
        </li>
      </ul>
    </section>
  </main>
</template>

<style scoped>
.mood-heat {
  margin: var(--gap);
  padding: 16px;
  border: 1px solid rgba(57, 123, 90, 0.10);
  border-radius: 20px;
  background: linear-gradient(135deg, #fff 0%, #f3f8f5 100%);
  box-shadow: 0 10px 24px rgba(57, 123, 90, 0.07);
}

.heat-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 12px;
}

.heat-head h2 {
  font-size: var(--font-lg);
}

.heat-head span {
  color: var(--color-text-secondary);
  font-size: clamp(14px, calc(var(--font-base) * 0.72), 18px);
}

.heat-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 7px;
}

.heat-day {
  min-width: 0;
  padding: 0;
  border: 0;
  background: transparent;
  font: inherit;
  display: grid;
  justify-items: center;
  gap: 6px;
  color: var(--color-text-secondary);
  font-size: clamp(12px, calc(var(--font-base) * 0.55), 15px);
  cursor: pointer;
}

.heat-day > span:last-child {
  max-width: 100%;
  line-height: 1.15;
  text-align: center;
}

.heat-cell {
  width: 100%;
  max-width: 42px;
  height: 42px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 14px;
  background: #edf1ef;
  color: transparent;
}

.heat-great .heat-cell {
  background: #397b5a;
  color: #fff;
}

.heat-good .heat-cell {
  background: #5a9670;
  color: #fff;
}

.heat-normal .heat-cell {
  background: #83aa7c;
  color: #fff;
}

.heat-tired .heat-cell {
  background: #b6c99c;
  color: #fff;
}

.heat-unwell .heat-cell {
  background: #dce8d7;
  color: #63835f;
}

.heat-day.diary .heat-cell {
  background: #d6a64a;
  color: #fff;
}

.heat-day.today .heat-cell {
  outline: 3px solid rgba(57, 123, 90, 0.18);
  outline-offset: 3px;
}

.heat-legend {
  margin-top: 12px;
  color: var(--color-text-secondary);
  font-size: clamp(13px, calc(var(--font-base) * 0.65), 17px);
  text-align: center;
}

.history-toggle {
  width: 100%;
  min-height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin-top: 12px;
  border: 1px solid rgba(57, 123, 90, 0.18);
  border-radius: 14px;
  background: #fff;
  color: var(--color-primary);
  font: inherit;
  font-size: clamp(15px, calc(var(--font-base) * 0.75), 20px);
  font-weight: 700;
}

.mood-history {
  display: grid;
  gap: 8px;
  margin-top: 12px;
}

.history-message {
  padding: 14px 8px;
  color: var(--color-text-secondary);
  font-size: clamp(14px, calc(var(--font-base) * 0.7), 18px);
  text-align: center;
}

.history-record {
  width: 100%;
  min-height: 48px;
  display: grid;
  grid-template-columns: 16px 1fr auto 20px;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border: 1px solid #e8ede9;
  border-radius: 12px;
  background: #fff;
  color: var(--color-text);
  font: inherit;
  font-size: clamp(14px, calc(var(--font-base) * 0.7), 18px);
  text-align: left;
}

.history-record.selected {
  border-color: var(--color-primary);
  background: #f3f8f5;
}

.history-record.diary {
  border-left: 4px solid #d6a64a;
}

.history-mood-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: #dce8d7;
}

.history-mood-dot.heat-great { background: #397b5a; }
.history-mood-dot.heat-good { background: #5a9670; }
.history-mood-dot.heat-normal { background: #83aa7c; }
.history-mood-dot.heat-tired { background: #b6c99c; }
.history-mood-dot.heat-unwell { background: #dce8d7; }
.history-mood-dot.diary { background: #d6a64a; }

.history-record-date {
  font-weight: 700;
}

.history-record-label {
  color: var(--color-text-secondary);
}

.history-detail {
  padding: 14px;
  border-radius: 14px;
  background: #fff7e8;
  color: #604d2d;
  font-size: clamp(14px, calc(var(--font-base) * 0.7), 18px);
  line-height: 1.65;
  overflow-wrap: anywhere;
}

@media (max-width: 360px) {
  .heat-grid {
    gap: 3px;
  }

  .heat-day {
    font-size: clamp(11px, calc(var(--font-base) * 0.45), 12px);
  }
}

.history-detail p {
  margin-top: 8px;
}

.history-detail .history-no-note {
  color: var(--color-text-secondary);
}

.mood-button {
  background: linear-gradient(180deg, #fff 0%, #f8faf8 100%);
  box-shadow: 0 8px 20px rgba(37, 49, 43, 0.05);
}

.mood-button.active {
  transform: translateY(-3px);
  border-width: 3px;
  box-shadow: 0 12px 26px rgba(57, 123, 90, 0.14);
}

.mood-emoji {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  max-width: 42px;
  aspect-ratio: 1;
  border-radius: 50%;
  background: var(--color-primary-light);
  font-size: clamp(22px, calc(var(--font-lg) * 0.85), 26px);
  line-height: 1;
  filter: saturate(0.9);
}

.page-title {
  padding-bottom: 18px;
}

.section {
  margin-top: var(--gap);
}

.section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 var(--gap) 12px;
  font-size: var(--font-lg);
}

.section-title .app-icon {
  color: var(--color-primary);
}

.quote-status {
  padding: 14px;
  font-size: var(--font-base);
  text-align: center;
}

.quote-status .btn-primary {
  margin-top: 10px;
}

.error-message {
  color: var(--color-danger);
}

.retry-button {
  margin-top: var(--gap);
}

.mood-list {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 6px;
}

.mood-button {
  min-width: 0;
  min-height: 104px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 10px 2px;
  border: 2px solid #eee;
  border-radius: var(--radius);
  background-color: #fff;
  color: var(--color-text-secondary);
  font-size: clamp(14px, calc(var(--font-base) * 0.68), 18px);
}

.mood-button.active {
  border-color: var(--color-primary);
  background-color: var(--color-primary-light);
  color: var(--color-primary);
  font-weight: 600;
}

.mood-face {
  width: 44px;
  height: 44px;
}

.mood-label {
  max-width: 100%;
  line-height: 1.2;
}

.mood-emoji {
  max-width: 42px;
  font-size: clamp(22px, calc(var(--font-lg) * 0.85), 26px);
}

.custom-mood {
  display: grid;
  gap: 8px;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid #eee;
}

.custom-mood-label {
  color: var(--color-primary);
  font-size: clamp(16px, calc(var(--font-base) * 0.82), 22px);
  font-weight: 700;
}

.custom-mood-input {
  width: 100%;
  min-height: 96px;
  padding: 12px;
  border: 2px solid #ddd;
  border-radius: var(--radius);
  font-family: inherit;
  font-size: var(--font-base);
  line-height: 1.5;
  resize: vertical;
}

.custom-mood-input:focus {
  outline: none;
  border-color: var(--color-primary);
}

.btn-save-note {
  display: block;
  width: 100%;
  min-height: var(--btn-height);
  padding: 8px 12px;
  border: 2px solid var(--color-primary);
  border-radius: var(--radius);
  background-color: #fff;
  color: var(--color-primary);
  font-size: var(--font-base);
  font-weight: 600;
}

.btn-save-note:active {
  background-color: var(--color-primary-light);
}

.breath-card {
  text-align: center;
  background:
    radial-gradient(circle at 50% 38%, rgba(57, 123, 90, 0.08), transparent 160px),
    #fff;
}

.breath-circle {
  width: 168px;
  height: 168px;
  margin: 8px auto 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background-color: var(--color-primary-light);
  color: var(--color-primary);
  font-size: var(--font-lg);
  font-weight: 600;
  transform: scale(0.85);
}

.breath-circle.idle {
  transform: scale(0.85);
  transition: none;
}

.breath-circle.phase-0 {
  transform: scale(1.12);
  transition: transform 4s ease-in-out;
}

.breath-circle.phase-1 {
  transform: scale(1.12);
  transition: transform 0.8s ease-in-out;
}

.breath-circle.phase-2 {
  transform: scale(0.8);
  transition: transform 6s ease-in-out;
}

.breath-hint {
  margin-bottom: 20px;
  font-size: var(--font-base);
  color: var(--color-text-secondary);
  line-height: 1.6;
}

.tip-list {
  display: grid;
  gap: var(--gap);
  margin: 0 var(--gap);
  list-style: none;
}

.tip-card {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  margin: 0;
}

.tip-icon {
  flex-shrink: 0;
  width: 48px;
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background-color: var(--color-primary-light);
  color: var(--color-primary);
}

.tip-title {
  margin-bottom: 6px;
  font-size: var(--font-base);
  font-weight: 600;
}

.tip-text {
  font-size: var(--font-base);
  color: var(--color-text-secondary);
  line-height: 1.6;
}
</style>
