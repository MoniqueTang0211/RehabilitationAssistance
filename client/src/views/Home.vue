<script setup>
// 首页（负责人：A）：康复进度 + 今日任务概览 + 连续打卡
import { computed, onMounted, ref } from 'vue'
import ProgressBar from '../components/ProgressBar.vue'
import AppIcon from '../components/AppIcon.vue'
import { getProgress } from '../api/progress'
import { getRecords, getTodayPlan } from '../api/plan'
import { getEmergencyContacts, getProfile } from '../api/user'
import { getRecentMoods } from '../api/mood'
import store, { settings } from '../store'
import { showToast } from '../utils/toast'
import { telHref } from '../utils/dial'

const stageMap = { early: '康复初期', middle: '康复中期', late: '康复后期' }

const progress = ref(null)
const loading = ref(true)

const tasks = ref([])
const tasksLoading = ref(true)

const records = ref([])
const streak = ref(0)
const weekDays = ref([])
const greetingName = computed(() => store.userInfo?.name || '')
const emergencyContacts = ref([])
const emergencyConfirmOpen = ref(false)
const todayMood = ref('great')
const moodEmojis = {
  great: '😊',
  good: '🙂',
  normal: '😐',
  tired: '😮‍💨',
  unwell: '😣'
}
const moodLabels = {
  great: '很好',
  good: '还不错',
  normal: '一般',
  tired: '有点累',
  unwell: '不舒服'
}

async function loadEmergencyContacts() {
  try {
    emergencyContacts.value = (await getEmergencyContacts()).sort((a, b) => a.order - b.order)
  } catch (error) {
    showToast(error.message || '紧急联系人暂时无法加载')
  }
}

async function loadTodayMood() {
  try {
    const records = await getRecentMoods()
    const today = localDateKey(new Date())
    todayMood.value = records.find((record) => record.date === today)?.mood || 'great'
  } catch {
    todayMood.value = 'great'
  }
}

async function loadGreeting() {
  try {
    const profile = await getProfile()
    if (profile && profile.name) {
      store.userInfo = { ...store.userInfo, ...profile }
      localStorage.setItem('rehab-user', JSON.stringify(store.userInfo))
    }
  } catch {
    // 称呼缓存存在时仍可正常展示
  }
}
function localDateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function buildStreak(list) {
  const byDate = {}
  for (const record of Array.isArray(list) ? list : []) {
    if (!record.date) continue
    if (!byDate[record.date]) byDate[record.date] = []
    byDate[record.date].push(record)
  }

  const completeDate = (date) => {
    const items = byDate[date] || []
    return items.length > 0 && items.every((item) => item.status === 'done')
  }

  const now = new Date()
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7))
  const days = []
  for (let i = 0; i < 7; i += 1) {
    const date = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i)
    const key = localDateKey(date)
    const weekday = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'][i]
    days.push({
      key,
      label: weekday,
      dateNum: date.getDate(),
      complete: completeDate(key),
      today: key === localDateKey(now)
    })
  }
  weekDays.value = days

  let cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  if (!completeDate(localDateKey(cursor))) {
    cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() - 1)
  }

  let count = 0
  while (count < 365) {
    const key = localDateKey(cursor)
    if (!completeDate(key)) break
    count += 1
    cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() - 1)
  }
  streak.value = count
}

async function loadRecords() {
  try {
    records.value = await getRecords()
    buildStreak(records.value)
  } catch {
    buildStreak([])
  }
}

const doneCount = computed(() => tasks.value.filter((t) => t.status === 'done').length)
const totalCount = computed(() => tasks.value.length)
const todayPercent = computed(() =>
  totalCount.value === 0 ? 0 : Math.round((doneCount.value / totalCount.value) * 100)
)
// 首页只展示前 3 条，完整列表在训练页
const previewTasks = computed(() => tasks.value.slice(0, 3))

async function loadProgress() {
  try {
    progress.value = await getProgress()
  } catch (e) {
    showToast(e.message || '加载失败，请稍后再试')
  } finally {
    loading.value = false
  }
}

// 概览类数据加载失败不阻塞首页主体
async function loadTodayPlan() {
  try {
    const result = await getTodayPlan()
    tasks.value = Array.isArray(result) ? result : []
    // 设置中开启「训练提醒」时，进首页提示未完成的训练
    const pending = tasks.value.filter((t) => t.status !== 'done').length
    if (settings.reminders && pending > 0) {
      setTimeout(() => showToast(`今天还有 ${pending} 项训练没完成，记得做哦`, 3000), 800)
    }
  } catch (e) {
    tasks.value = []
  } finally {
    tasksLoading.value = false
  }
}

onMounted(() => {
  loadGreeting()
  loadEmergencyContacts()
  loadTodayMood()
  loadProgress()
  loadTodayPlan()
  loadRecords()
})
</script>

<template>
  <main class="page-with-tab home-page">
    <header class="home-header">
      <div class="page-title">
        <span class="title-icon"><AppIcon name="home" :size="30" /></span>
        <span>
          您好{{ greetingName ? `，${greetingName}` : '，朋友' }}
        </span>
      </div>
      <button class="emergency-home" type="button" @click="emergencyConfirmOpen = true">
        <AppIcon name="phone" :size="22" />
        <span>求助</span>
      </button>
    </header>

    <div v-if="loading" class="card loading-tip">加载中…</div>

    <template v-else-if="progress">
      <section class="streak-hero" aria-label="连续打卡">
        <div class="streak-copy">
          <span class="streak-kicker"><span class="flame">🔥</span> 连续打卡</span>
          <strong class="streak-number">{{ streak }}<small>天</small></strong>
        </div>
        <div class="week-strip" aria-label="近七天打卡情况">
          <div v-for="day in weekDays" :key="day.key" class="week-day" :class="{ complete: day.complete, today: day.today }">
            <span class="week-dot">
              <AppIcon v-if="day.complete" name="check" :size="18" />
              <span v-else>{{ day.dateNum }}</span>
            </span>
            <span class="week-label">{{ day.label }}</span>
          </div>
        </div>
      </section>

      <div class="card progress-card">
        <div class="progress-heading">
          <div>
            <span class="eyebrow">康复阶段</span>
            <div class="stage">{{ stageMap[progress.stage] || '康复初期' }}</div>
          </div>
          <div class="mood-mini" :aria-label="`今日心情记录：${moodLabels[todayMood] || '很好'}`">
            <span class="mood-mini-label">今日心情记录</span>
            <span class="mood-mini-emoji" :class="`heat-${todayMood}`" aria-hidden="true">
              {{ moodEmojis[todayMood] || moodEmojis.great }}
            </span>
          </div>
        </div>
        <ProgressBar :percent="todayPercent" />
      </div>

      <div class="card entry">
        <router-link to="/training">
          <button class="btn-primary entry-btn">
            去做今日训练
            <AppIcon name="arrow-right" :size="26" />
          </button>
        </router-link>
      </div>

      <section class="card" aria-labelledby="today-task-title">
        <div class="section-head">
          <h2 id="today-task-title" class="section-title">
            <AppIcon name="dumbbell" :size="26" />今日任务
          </h2>
          <span v-if="totalCount > 0" class="task-count">{{ doneCount }}/{{ totalCount }} 已完成</span>
        </div>

        <p v-if="tasksLoading" class="section-message" role="status">正在加载今日任务…</p>
        <p v-else-if="totalCount === 0" class="section-message">今日暂无训练任务。</p>
        <template v-else>
          <ul class="task-preview">
            <li v-for="task in previewTasks" :key="task.id" class="task-item">
              <span class="task-status" :class="{ done: task.status === 'done' }">
                <AppIcon :name="task.status === 'done' ? 'check' : 'clock'" :size="22" />
              </span>
              <span class="task-name">{{ task.title }}</span>
              <span class="task-meta">
                {{ task.status === 'done' ? '已完成' : `${task.duration} 分钟` }}
              </span>
            </li>
          </ul>
          <router-link v-if="totalCount > previewTasks.length" class="task-more" to="/training">
            查看全部 {{ totalCount }} 项任务
            <AppIcon name="arrow-right" :size="22" />
          </router-link>
        </template>
      </section>

    </template>

    <div v-if="emergencyConfirmOpen" class="emergency-mask" @click.self="emergencyConfirmOpen = false">
      <section class="emergency-confirm" role="dialog" aria-modal="true" aria-labelledby="emergency-confirm-title">
        <div class="emergency-confirm-icon"><AppIcon name="phone" :size="30" /></div>
        <h2 id="emergency-confirm-title">紧急求助</h2>
        <p v-if="emergencyContacts[0]">
          将拨打 <strong>{{ emergencyContacts[0].name }}</strong><br />
          {{ emergencyContacts[0].phone }}
        </p>
        <p v-else>尚未设置紧急联系人，请先到“我的”添加联系人。</p>
        <div class="emergency-confirm-actions">
          <button type="button" class="emergency-cancel" @click="emergencyConfirmOpen = false">取消</button>
          <a
            v-if="telHref(emergencyContacts[0]?.phone)"
            class="emergency-call"
            :href="telHref(emergencyContacts[0].phone)"
            @click="emergencyConfirmOpen = false"
          >
            确认拨打
          </a>
          <button v-else type="button" class="emergency-call" disabled>
            确认拨打
          </button>
        </div>
        <router-link v-if="!emergencyContacts[0]" class="emergency-settings-link" to="/profile" @click="emergencyConfirmOpen = false">
          设置紧急联系人
        </router-link>
      </section>
    </div>
  </main>
</template>

<style scoped>
.home-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
}

.home-header .page-title {
  min-width: 0;
  margin: 0;
  padding-right: 4px;
  padding: 14px var(--gap) 10px;
  font-size: clamp(24px, calc(var(--font-xl) * 0.78), 32px);
}

.home-header .title-icon {
  width: 44px;
  height: 44px;
}

.emergency-home {
  min-width: 62px;
  min-height: 48px;
  flex-shrink: 0;
  display: grid;
  justify-items: center;
  align-content: center;
  gap: 1px;
  margin-right: 16px;
  padding: 4px 8px;
  border: 1px solid rgba(189, 69, 69, 0.24);
  border-radius: 14px;
  background: #fff6f5;
  color: var(--color-danger);
  font-size: clamp(15px, calc(var(--font-base) * 0.7), 18px);
  font-weight: 700;
}

.emergency-mask {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 18px;
  background: rgba(25, 38, 31, 0.48);
  backdrop-filter: blur(4px);
}

.emergency-confirm {
  width: min(100%, 360px);
  padding: 24px;
  border-radius: 24px;
  background: #fff;
  text-align: center;
  box-shadow: 0 24px 70px rgba(21, 33, 27, 0.24);
}

.emergency-confirm-icon {
  width: 62px;
  height: 62px;
  display: grid;
  place-items: center;
  margin: 0 auto 12px;
  border-radius: 20px;
  background: #fff0ef;
  color: var(--color-danger);
}

.emergency-confirm h2 {
  margin-bottom: 8px;
  font-size: var(--font-lg);
}

.emergency-confirm p {
  color: var(--color-text-secondary);
  font-size: var(--font-base);
  line-height: 1.6;
}

.emergency-confirm-actions {
  display: grid;
  grid-template-columns: 1fr 1.3fr;
  gap: 10px;
  margin-top: 20px;
}

.emergency-confirm-actions button,
.emergency-confirm-actions a {
  display: grid;
  place-items: center;
  min-height: 54px;
  border-radius: 14px;
  font: inherit;
  font-size: var(--font-base);
  font-weight: 700;
  text-decoration: none;
}

.emergency-cancel {
  border: 1px solid #dfe5e1;
  background: #fff;
  color: var(--color-text-secondary);
}

.emergency-call {
  border: 0;
  background: var(--color-danger);
  color: #fff;
}

.emergency-call:disabled {
  opacity: 0.45;
}

.emergency-settings-link {
  display: inline-block;
  margin-top: 16px;
  color: var(--color-primary);
  font-size: var(--font-base);
  font-weight: 700;
  text-decoration: none;
}

.streak-hero {
  position: relative;
  display: grid;
  grid-template-columns: 1fr;
  align-items: center;
  gap: 10px;
  margin: 0 var(--gap) var(--gap);
  padding: 16px;
  overflow: hidden;
  border-radius: 24px;
  background:
    radial-gradient(circle at 90% 10%, rgba(255, 255, 255, 0.35), transparent 120px),
    linear-gradient(135deg, #397b5a 0%, #285b43 100%);
  color: #fff;
  box-shadow: 0 18px 36px rgba(57, 123, 90, 0.22);
}

.streak-hero::after {
  content: '';
  position: absolute;
  right: -36px;
  bottom: -54px;
  width: 150px;
  height: 150px;
  border: 24px solid rgba(255, 255, 255, 0.06);
  border-radius: 50%;
}

.streak-copy,
.week-strip {
  position: relative;
  z-index: 1;
}

.streak-copy {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.streak-kicker {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: clamp(15px, calc(var(--font-base) * 0.75), 20px);
  font-weight: 600;
  opacity: 0.92;
}

.flame {
  font-size: 20px;
}

.streak-number {
  display: flex;
  align-items: baseline;
  flex-shrink: 0;
  margin: 0;
  font-size: clamp(42px, calc(var(--font-xl) * 1.4), 56px);
  line-height: 1;
  letter-spacing: -0.04em;
}

.streak-number small {
  margin-left: 6px;
  font-size: clamp(16px, calc(var(--font-lg) * 0.75), 22px);
}

.week-strip {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 3px;
  align-items: end;
}

.week-day {
  display: grid;
  justify-items: center;
  gap: 4px;
  color: rgba(255, 255, 255, 0.7);
  font-size: clamp(13px, calc(var(--font-base) * 0.68), 17px);
}

.week-dot {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: 1px solid rgba(255, 255, 255, 0.28);
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.08);
}

.week-day.complete .week-dot {
  border-color: #fff;
  background: #fff;
  color: #397b5a;
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.12);
}

.week-label {
  min-height: 16px;
  font-size: clamp(11px, calc(var(--font-base) * 0.55), 14px);
  line-height: 1.15;
  text-align: center;
}

.week-day.today .week-label {
  color: #fff;
  font-weight: 800;
  text-decoration: underline;
  text-underline-offset: 4px;
}

.progress-card {
  background: linear-gradient(135deg, #fff 0%, #f4f8f5 100%);
}

.progress-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 10px;
}

.eyebrow {
  display: block;
  margin-bottom: 3px;
  color: var(--color-text-secondary);
  font-size: clamp(15px, calc(var(--font-base) * 0.72), 18px);
}

.mood-mini {
  display: grid;
  justify-items: end;
  gap: 5px;
}

.mood-mini-label {
  color: var(--color-text-secondary);
  font-size: clamp(14px, calc(var(--font-base) * 0.68), 17px);
}

.mood-mini-emoji {
  width: 42px;
  height: 42px;
  display: grid;
  place-items: center;
  border-radius: 14px;
  background: #f5f8f6;
  font-size: 30px;
}

.mood-mini-emoji.heat-great { background: #e4f2e7; }
.mood-mini-emoji.heat-good { background: #eaf3e8; }
.mood-mini-emoji.heat-normal { background: #f6f0dc; }
.mood-mini-emoji.heat-tired { background: #f6ebdf; }
.mood-mini-emoji.heat-unwell { background: #f7e8e8; }

.title-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 54px;
  height: 54px;
  flex-shrink: 0;
  border-radius: 18px;
  background: var(--color-primary-light);
  color: var(--color-primary);
}

.loading-tip {
  text-align: center;
  color: var(--color-text-secondary);
  padding: 40px var(--gap);
}

.stage {
  font-size: var(--font-lg);
  font-weight: 700;
  margin-bottom: 0;
}

.entry a {
  text-decoration: none;
}

.entry-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
}

.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 14px;
  flex-wrap: wrap;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: var(--font-lg);
}

.section-title .app-icon {
  color: var(--color-primary);
}

.task-count {
  font-size: var(--font-base);
  color: var(--color-text-secondary);
  white-space: normal;
  text-align: right;
}

.section-message {
  font-size: var(--font-base);
  color: var(--color-text-secondary);
}

.task-preview {
  display: grid;
  gap: 12px;
  list-style: none;
}

.task-item {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  font-size: var(--font-base);
}

.task-status {
  display: flex;
  color: var(--color-text-secondary);
}

.task-status.done {
  color: var(--color-primary);
}

.task-name {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}

.task-meta {
  max-width: 45%;
  color: var(--color-text-secondary);
  white-space: normal;
  text-align: right;
}

.task-more {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
  margin-top: 12px;
  font-size: var(--font-base);
  color: var(--color-primary);
  text-decoration: none;
}

@media (max-width: 520px) {
  .streak-hero {
    grid-template-columns: 1fr;
  }

  .week-strip {
    width: 100%;
  }
}

@media (max-width: 360px) {
  .home-header .page-title {
    padding: 10px 4px 8px 18px;
    font-size: clamp(20px, calc(var(--font-xl) * 0.65), 26px);
  }

  .home-header .title-icon {
    width: 38px;
    height: 38px;
  }

  .emergency-home {
    margin-right: 12px;
  }

  .streak-copy {
    flex-wrap: wrap;
    gap: 6px 10px;
  }

  .streak-hero {
    gap: 6px;
    margin-bottom: 10px;
    padding: 12px;
  }

  .progress-heading {
    flex-wrap: nowrap;
  }

  .mood-mini {
    width: auto;
    justify-items: end;
  }

  .progress-card {
    margin-bottom: 10px;
    padding: 14px;
  }

  .entry {
    margin-bottom: 10px;
    padding: 12px;
  }

  .section-head {
    margin-bottom: 8px;
  }

  .task-preview {
    gap: 8px;
  }

  .home-page {
    padding-bottom: 64px;
  }
}
</style>
