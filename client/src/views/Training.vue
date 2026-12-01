<script setup>
// 康复训练页（负责人：B）：今日完成度 + 任务列表 + 打卡 + 历史记录
import { ref, computed, onMounted } from 'vue'
import TaskCard from '../components/TaskCard.vue'
import ProgressBar from '../components/ProgressBar.vue'
import AppIcon from '../components/AppIcon.vue'
import { getTodayPlan, checkin, cancelCheckin, getRecords } from '../api/plan'
import { showToast } from '../utils/toast'

const tasks = ref([]) // 今日任务
const records = ref([]) // 历史打卡记录
const loading = ref(true)
const busyTaskId = ref('') // 正在提交打卡的任务，防止连点
const cancelingTaskId = ref('') // 正在撤销打卡的任务，防止连点
const recentThreeDays = ref([])
const historyOpen = ref(false)

const doneCount = computed(() => tasks.value.filter((t) => t.status === 'done').length)
const todayPercent = computed(() =>
  tasks.value.length === 0 ? 0 : Math.round((doneCount.value / tasks.value.length) * 100)
)

async function load() {
  loading.value = true
  try {
    tasks.value = await getTodayPlan()
    records.value = await getRecords()
    buildRecentThreeDays()
  } catch (e) {
    showToast(e.message || '加载失败，请稍后再试')
  } finally {
    loading.value = false
  }
}

async function onCheckin(item) {
  if (item.status === 'done' || busyTaskId.value) return
  busyTaskId.value = item.taskId
  try {
    const data = await checkin(item.taskId)
    const target = tasks.value.find((t) => t.taskId === item.taskId)
    if (target) {
      target.status = data.record.status
      target.checkedAt = data.record.checkedAt
    }
    // 历史记录同步更新，避免重新请求
    const today = localDateKey(new Date())
    const rec = records.value.find(
      (record) => record.taskId === item.taskId && record.date === today
    )
    if (rec) {
      rec.status = 'done'
      rec.checkedAt = data.record.checkedAt
    }
    buildRecentThreeDays()
    showToast('打卡成功，继续加油！')
  } catch (e) {
    showToast(e.message || '打卡失败，请稍后再试')
    if (e.code === 40901) {
      item.status = 'done' // 重复打卡兜底：刷新为已完成
    }
  } finally {
    busyTaskId.value = ''
  }
}

// 撤销打卡：还原为未完成，同步今日任务与历史记录
async function onCancelCheckin(item) {
  if (item.status !== 'done' || cancelingTaskId.value || busyTaskId.value) return
  cancelingTaskId.value = item.taskId
  try {
    const data = await cancelCheckin(item.taskId)
    const target = tasks.value.find((t) => t.taskId === item.taskId)
    if (target) {
      target.status = data.record.status
      target.checkedAt = data.record.checkedAt
    }
    const dateStr = localDateKey(new Date())
    const rec = records.value.find(
      (r) => r.taskId === item.taskId && r.date === dateStr && r.status === 'done'
    )
    if (rec) {
      rec.status = 'pending'
      rec.checkedAt = null
    }
    buildRecentThreeDays()
    showToast('已撤销打卡。')
  } catch (e) {
    showToast(e.message || '撤销失败，请稍后再试')
  } finally {
    cancelingTaskId.value = ''
  }
}

// 历史记录按日期分组倒序（今天的不重复展示，今日进度已在上方）
const historyGroups = computed(() => {
  const dateStr = localDateKey(new Date())
  const byDate = {}
  for (const r of records.value) {
    if (r.date === dateStr) continue
    ;(byDate[r.date] = byDate[r.date] || []).push(r)
  }
  return Object.keys(byDate)
    .sort((a, b) => (a < b ? 1 : -1))
    .map((date) => ({
      date,
      items: byDate[date],
      done: byDate[date].filter((r) => r.status === 'done').length
    }))
})

function localDateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function buildRecentThreeDays() {
  const byDate = {}
  for (const record of records.value) {
    if (!byDate[record.date]) byDate[record.date] = []
    byDate[record.date].push(record)
  }
  const now = new Date()
  recentThreeDays.value = Array.from({ length: 3 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (2 - index))
    const key = localDateKey(date)
    const items = byDate[key] || []
    return {
      key,
      label: index === 2 ? '今天' : `${date.getMonth() + 1}/${date.getDate()}`,
      done: items.filter((item) => item.status === 'done').length,
      total: items.length,
      complete: items.length > 0 && items.every((item) => item.status === 'done')
    }
  })
}

function fmtTime(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

onMounted(load)
</script>

<template>
  <main class="page-with-tab">
    <div class="page-title"><AppIcon name="dumbbell" :size="32" />今日康复训练</div>

    <!-- 今日完成度 -->
    <div v-if="!loading && tasks.length > 0" class="card summary">
      <div class="summary-text">今日完成 {{ doneCount }} / {{ tasks.length }} 项</div>
      <ProgressBar :percent="todayPercent" />
    </div>

    <div v-if="loading" class="card empty-tip">加载中…</div>
    <div v-else-if="tasks.length === 0" class="card empty-tip">今日暂无任务，好好休息</div>

    <template v-else>
      <TaskCard
        v-for="item in tasks"
        :key="item.taskId"
        :item="item"
        :busy="busyTaskId === item.taskId || cancelingTaskId === item.taskId"
        @checkin="onCheckin"
        @cancel="onCancelCheckin"
      />
    </template>

    <section v-if="!loading" class="recent-five" aria-label="近三天打卡">
      <div v-for="day in recentThreeDays" :key="day.key" class="recent-day" :class="{ complete: day.complete, today: day.label === '今天' }">
        <span class="recent-check"><AppIcon v-if="day.complete" name="check" :size="18" /></span>
        <span>{{ day.label }}</span>
        <small>{{ day.total ? `${day.done}/${day.total}` : '—' }}</small>
      </div>
    </section>

    <!-- 历史打卡记录 -->
    <div v-if="!loading && historyGroups.length > 0" class="history">
      <button class="history-title" type="button" :aria-expanded="historyOpen" @click="historyOpen = !historyOpen">
        <AppIcon name="clock" :size="26" />历史打卡记录
        <span>{{ historyOpen ? '收起' : '查看' }}</span>
      </button>
      <template v-if="historyOpen">
        <div v-for="g in historyGroups" :key="g.date" class="card history-card">
          <div class="history-date">
            {{ g.date }}
            <span class="history-stat">完成 {{ g.done }} / {{ g.items.length }} 项</span>
          </div>
          <div v-for="r in g.items" :key="r.id" class="history-item">
            <span>{{ r.title }}</span>
            <span class="history-right" :class="{ missed: r.status !== 'done' }">
              {{ r.status === 'done' ? `已打卡 ${fmtTime(r.checkedAt)}` : '未完成' }}
            </span>
          </div>
        </div>
      </template>
    </div>
  </main>
</template>

<style scoped>
.recent-five {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin: 16px var(--gap) 8px;
  padding: 14px 10px;
  border: 1px solid rgba(57, 123, 90, 0.10);
  border-radius: 16px;
  background: #fff;
}

.recent-day {
  display: grid;
  justify-items: center;
  gap: 6px;
  color: var(--color-text-secondary);
  font-size: clamp(14px, calc(var(--font-base) * 0.72), 18px);
}

.recent-day small {
  font-size: clamp(13px, calc(var(--font-base) * 0.62), 16px);
  color: var(--color-text-secondary);
}

.recent-check {
  width: 34px;
  height: 34px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid #dfe5e1;
  border-radius: 50%;
  background: #f7faf8;
  color: var(--color-primary);
}

.recent-day.complete .recent-check {
  border-color: var(--color-primary);
  background: var(--color-primary);
  color: #fff;
}

.summary {
  margin-bottom: var(--gap);
  border: 1px solid rgba(57, 123, 90, 0.12);
  background:
    radial-gradient(circle at 95% 10%, rgba(57, 123, 90, 0.10), transparent 150px),
    linear-gradient(135deg, #ffffff 0%, #edf6f0 100%);
  box-shadow: 0 14px 32px rgba(57, 123, 90, 0.10);
}

.summary-text {
  font-size: var(--font-lg);
  font-weight: 700;
  margin-bottom: 12px;
}

.empty-tip {
  text-align: center;
  font-size: var(--font-lg);
  color: var(--color-text-secondary);
  padding: 40px var(--gap);
}

.history {
  margin-top: 24px;
}

.history-title {
  width: 100%;
  min-height: 52px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border: 0;
  border-radius: 14px;
  background: #f2f7f4;
  color: var(--color-text);
  font: inherit;
  font-size: var(--font-lg);
  font-weight: 700;
  margin-bottom: 12px;
}

.history-title > span {
  margin-left: auto;
  color: var(--color-primary);
  font-size: var(--font-base);
}
.history-title .app-icon {
  color: var(--color-primary);
}

.history-card {
  margin-bottom: 12px;
}

.history-date {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 6px 12px;
  font-size: var(--font-base);
  font-weight: 700;
  padding-bottom: 8px;
  border-bottom: 1px solid #eee;
}

.history-stat {
  font-size: clamp(14px, calc(var(--font-base) * 0.72), 18px);
  font-weight: 400;
  color: var(--color-text-secondary);
}

.history-item {
  display: flex;
  justify-content: space-between;
  font-size: var(--font-base);
  padding: 8px 0;
}

.history-right {
  color: var(--color-primary);
}

.history-right.missed {
  color: var(--color-text-secondary);
}
</style>
