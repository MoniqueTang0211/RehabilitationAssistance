<script setup>
// 个人中心页（负责人：C）：用户信息 + 字体三档调节 + 紧急拨号 + 退出登录
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import FontSizeSetting from '../components/FontSizeSetting.vue'
import AppIcon from '../components/AppIcon.vue'
import {
  getEmergencyContacts,
  getProfile,
  saveEmergencyContacts,
  saveSettings,
  saveSecurityQuestion
} from '../api/user'
import { SECURITY_QUESTIONS } from '../api/auth'
import { sendFeedback as postFeedback } from '../api/feedback'
import store, { setFontSize, clearLogin, settings, setSetting } from '../store'
import { telHref } from '../utils/dial'
import { showToast } from '../utils/toast'

const router = useRouter()

const profile = ref(null)
const loading = ref(true)
const loadError = ref('')
const savingFontSize = ref(false)
const settingsOpen = ref(false)
const emergencyContacts = ref([])
const hospitalPhone = ref(localStorage.getItem('rehab-hospital-phone') || '')
const feedback = ref(localStorage.getItem('rehab-feedback') || '')
const sendingFeedback = ref(false)
const privacyOpen = ref(false)

const contactOpen = ref(false)
const hospitalDraftPhone = ref('')
const savingContacts = ref(false)

async function loadEmergencyContacts() {
  try {
    const saved = await getEmergencyContacts()
    if (saved.length) {
      emergencyContacts.value = saved.sort((a, b) => a.order - b.order)
      return
    }

    const legacy = JSON.parse(localStorage.getItem('rehab-emergency-contacts') || '[]')
    if (legacy.length) {
      emergencyContacts.value = await saveEmergencyContacts(legacy)
      localStorage.removeItem('rehab-emergency-contacts')
      return
    }
    emergencyContacts.value = []
  } catch (error) {
    showToast(error.message || '紧急联系人加载失败，请稍后重试')
  }
}

async function persistEmergencyContacts(contacts) {
  if (savingContacts.value) return
  savingContacts.value = true
  try {
    emergencyContacts.value = await saveEmergencyContacts(contacts)
  } catch (error) {
    showToast(error.message || '紧急联系人保存失败，请重试')
  } finally {
    savingContacts.value = false
  }
}

const newContactName = ref('')
const newContactPhone = ref('')

async function addEmergencyContact() {
  const name = newContactName.value.trim()
  const phone = newContactPhone.value.trim()
  if (!name || !phone) {
    showToast('请填写联系人姓名和电话')
    return
  }
  if (!/^[-+0-9\s()]{3,20}$/.test(phone)) {
    showToast('请输入有效的联系电话')
    return
  }
  await persistEmergencyContacts([...emergencyContacts.value, { name, phone }])
  if (emergencyContacts.value.some((contact) => contact.name === name && contact.phone === phone)) {
    newContactName.value = ''
    newContactPhone.value = ''
  }
}

async function moveEmergencyContact(index, direction) {
  const target = index + direction
  if (target < 0 || target >= emergencyContacts.value.length) return
  const copy = [...emergencyContacts.value]
  ;[copy[index], copy[target]] = [copy[target], copy[index]]
  await persistEmergencyContacts(copy)
}

async function removeEmergencyContact(index) {
  const copy = emergencyContacts.value.filter((_, i) => i !== index)
  await persistEmergencyContacts(copy)
}

function openContactSettings() {
  hospitalDraftPhone.value = hospitalPhone.value
  contactOpen.value = true
}

function saveHospitalPhone() {
  const hospital = hospitalDraftPhone.value.trim()
  if (hospital && !/^[-+0-9\s()]{3,20}$/.test(hospital)) {
    showToast('请输入有效的康复医院电话')
    return
  }
  hospitalPhone.value = hospital
  localStorage.setItem('rehab-hospital-phone', hospital)
  contactOpen.value = false
  showToast('紧急联系电话已保存')
}

async function sendFeedback() {
  const content = feedback.value.trim()
  if (!content) {
    showToast('请先写下建议')
    return
  }
  if (sendingFeedback.value) return

  sendingFeedback.value = true
  try {
    await postFeedback(content)
    feedback.value = ''
    localStorage.removeItem('rehab-feedback')
    showToast('建议已发送，感谢您的反馈')
  } catch (error) {
    showToast(error.message || '建议发送失败，请稍后重试')
  } finally {
    sendingFeedback.value = false
  }
}

// 密保问题弹层
const securityOpen = ref(false)
const savingSecurity = ref(false)
const sPassword = ref('')
const sQuestion = ref('')
const sAnswer = ref('')

function openSecurity() {
  sPassword.value = ''
  sQuestion.value = ''
  sAnswer.value = ''
  securityOpen.value = true
}

async function onSaveSecurity() {
  if (savingSecurity.value) return
  if (!sPassword.value) {
    showToast('请输入当前密码')
    return
  }
  if (!sQuestion.value) {
    showToast('请选择密保问题')
    return
  }
  const answer = sAnswer.value.trim()
  if (answer.length < 2 || answer.length > 30) {
    showToast('密保答案需为 2-30 个字')
    return
  }
  savingSecurity.value = true
  try {
    await saveSecurityQuestion({
      currentPassword: sPassword.value,
      securityQuestion: sQuestion.value,
      securityAnswer: answer
    })
    if (profile.value) profile.value.hasSecurityQuestion = true
    securityOpen.value = false
    showToast('密保问题已保存')
  } catch (error) {
    showToast(error.message || '保存失败，请稍后重试')
  } finally {
    savingSecurity.value = false
  }
}

async function loadProfile() {
  loading.value = true
  loadError.value = ''

  try {
    profile.value = await getProfile()
    setFontSize(profile.value.fontSize)
    document.documentElement.dataset.font = profile.value.fontSize
  } catch (error) {
    loadError.value = error.message || '暂时无法获取个人信息，请稍后重试'
  } finally {
    loading.value = false
  }
}

async function changeFontSize(fontSize) {
  if (savingFontSize.value) {
    return
  }

  savingFontSize.value = true
  try {
    profile.value = await saveSettings({ fontSize })
    setFontSize(profile.value.fontSize)
    document.documentElement.dataset.font = profile.value.fontSize
    showToast('字体设置已保存')
  } catch (error) {
    showToast(error.message || '字体设置保存失败，请稍后重试')
  } finally {
    savingFontSize.value = false
  }
}

const activeEmergencyIndex = ref(0)

const nextEmergencyPhone = computed(() =>
  emergencyContacts.value[activeEmergencyIndex.value + 1]?.phone || '120'
)

function advanceEmergencyContact() {
  setTimeout(() => {
    activeEmergencyIndex.value += 1
  }, 0)
}

function onLogout() {
  clearLogin()
  showToast('已退出登录')
  router.replace({ name: 'login' })
}

function toggleSetting(key) {
  setSetting(key, !settings[key])
}

onMounted(() => {
  loadEmergencyContacts()
  loadProfile()
})
</script>

<template>
  <main class="page-with-tab">
    <div class="page-header">
      <h1 class="page-title"><AppIcon name="user" :size="32" />个人中心</h1>
      <button class="settings-btn" type="button" @click="settingsOpen = true">
        <AppIcon name="settings" :size="24" />设置
      </button>
    </div>

    <section class="card profile-card" aria-labelledby="profile-title">
      <h2 id="profile-title" class="section-title">
        <AppIcon name="heart" :size="26" />个人信息
      </h2>
      <p v-if="loading" role="status">正在加载个人信息…</p>
      <div v-else-if="loadError" class="error-message" role="alert">
        <p>{{ loadError }}</p>
        <button class="btn-primary retry-button" type="button" @click="loadProfile">
          重试
        </button>
      </div>
      <dl v-else-if="profile" class="profile-details">
        <div>
          <dt>姓名</dt>
          <dd>{{ profile.name }}</dd>
        </div>
        <div v-if="profile.age">
          <dt>年龄</dt>
          <dd>{{ profile.age }} 岁</dd>
        </div>
      </dl>
    </section>

    <FontSizeSetting
      :font-size="profile?.fontSize || store.fontSize"
      :disabled="savingFontSize"
      @change="changeFontSize"
    />

    <section class="card emergency-card emergency-primary" aria-labelledby="emergency-title">
      <div class="emergency-heading">
        <div>
          <h2 id="emergency-title" class="section-title">
            <AppIcon name="phone" :size="26" />紧急求助
          </h2>
        </div>
        <button class="contact-edit" type="button" @click="openContactSettings">联系人设置</button>
      </div>

      <button
        v-if="!telHref(emergencyContacts[0]?.phone)"
        class="emergency-contact"
        type="button"
        disabled
      >
        <span class="emergency-icon"><AppIcon name="phone" :size="28" /></span>
        <span class="emergency-info">
          <strong>{{ emergencyContacts[0]?.name || '紧急联系人' }}</strong>
          <small>{{ emergencyContacts[0]?.phone || '尚未设置电话' }}</small>
        </span>
        <span class="call-label">拨打</span>
      </button>
      <a
        v-else
        class="emergency-contact"
        :href="telHref(emergencyContacts[0].phone)"
        @click="activeEmergencyIndex = 0"
      >
        <span class="emergency-icon"><AppIcon name="phone" :size="28" /></span>
        <span class="emergency-info">
          <strong>{{ emergencyContacts[0].name }}</strong>
          <small>{{ emergencyContacts[0].phone }}</small>
        </span>
        <span class="call-label">拨打</span>
      </a>

      <div class="emergency-grid">
        <a
          v-if="emergencyContacts.length > 1"
          class="secondary-call"
          :href="telHref(nextEmergencyPhone)"
          @click="advanceEmergencyContact"
        >
          <AppIcon name="phone" :size="22" />
          <span>
            <strong>{{ activeEmergencyIndex + 1 < emergencyContacts.length ? '拨下一位' : '拨打 120' }}</strong>
            <small>{{ activeEmergencyIndex + 1 < emergencyContacts.length ? '未接通时手动继续' : '联系人均未接通' }}</small>
          </span>
        </a>
        <a
          v-if="telHref(hospitalPhone)"
          class="secondary-call"
          :href="telHref(hospitalPhone)"
        >
          <AppIcon name="phone" :size="22" />
          <span><strong>康复医院</strong><small>{{ hospitalPhone || '未设置' }}</small></span>
        </a>
        <button v-else class="secondary-call" type="button" disabled>
          <AppIcon name="phone" :size="22" />
          <span><strong>康复医院</strong><small>未设置</small></span>
        </button>
        <a class="secondary-call ambulance" :href="telHref('120')">
          <AppIcon name="phone" :size="22" />
          <span><strong>急救 120</strong><small>立即拨打</small></span>
        </a>
      </div>
    </section>

    <section class="card security-card" aria-labelledby="security-title">
      <h2 id="security-title" class="section-title">
        <AppIcon name="lock" :size="26" />账号安全
      </h2>
      <div class="security-row">
        <div class="security-text">
          <p class="security-state">
            密保问题：{{ profile?.hasSecurityQuestion ? '已设置' : '未设置' }}
          </p>
          <p class="security-desc">忘记密码时需答对密保问题才能重置</p>
        </div>
        <button class="btn-outline" type="button" @click="openSecurity">
          {{ profile?.hasSecurityQuestion ? '修改' : '去设置' }}
        </button>
      </div>
    </section>

    <section class="card logout-card">
      <button class="btn-logout" type="button" @click="onLogout">
        <AppIcon name="logout" :size="24" />
        退出登录
      </button>
    </section>

    <div v-if="settingsOpen" class="settings-mask" @click.self="settingsOpen = false">
      <section
        class="settings-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
      >
        <div class="settings-head">
          <h2 id="settings-title" class="settings-title">系统设置</h2>
          <button class="icon-btn" type="button" aria-label="关闭设置" @click="settingsOpen = false">
            <AppIcon name="close" :size="28" />
          </button>
        </div>

        <div class="setting-row">
          <div class="setting-text">
            <p class="setting-name">护眼模式</p>
            <p class="setting-desc">米黄暖色背景，减少强光刺激</p>
          </div>
          <button
            class="switch"
            :class="{ on: settings.eyeCare }"
            type="button"
            role="switch"
            aria-label="护眼模式"
            :aria-checked="settings.eyeCare"
            @click="toggleSetting('eyeCare')"
          >
            <span class="switch-knob" />
          </button>
        </div>

        <div class="setting-row">
          <div class="setting-text">
            <p class="setting-name">训练提醒</p>
            <p class="setting-desc">进入首页时提醒今天未完成的训练</p>
          </div>
          <button
            class="switch"
            :class="{ on: settings.reminders }"
            type="button"
            role="switch"
            aria-label="训练提醒"
            :aria-checked="settings.reminders"
            @click="toggleSetting('reminders')"
          >
            <span class="switch-knob" />
          </button>
        </div>

        <div class="support-row feedback-row">
          <span class="support-icon"><AppIcon name="message" :size="24" /></span>
          <span class="feedback-text">
            <strong>联系我们 / 优化建议</strong>
            <textarea
              v-model="feedback"
              maxlength="300"
              rows="3"
              :disabled="sendingFeedback"
              placeholder="告诉我们可以在哪里优化"
            />
            <button
              class="small-save"
              type="button"
              :disabled="sendingFeedback || !feedback.trim()"
              @click="sendFeedback"
            >
              {{ sendingFeedback ? '发送中…' : '发送建议' }}
            </button>
          </span>
        </div>

        <button class="privacy-row" type="button" @click="privacyOpen = true">
          <AppIcon name="lock" :size="24" />
          <span>信息保密声明</span>
          <span class="support-arrow">›</span>
        </button>

        <button class="btn-primary settings-done" type="button" @click="settingsOpen = false">
          完成
        </button>
      </section>
    </div>

    <div v-if="contactOpen" class="settings-mask" @click.self="contactOpen = false">
      <section class="settings-panel" role="dialog" aria-modal="true" aria-labelledby="contact-title">
        <div class="settings-head">
          <h2 id="contact-title" class="settings-title">紧急联系电话</h2>
          <button class="icon-btn" type="button" aria-label="关闭" @click="contactOpen = false">
            <AppIcon name="close" :size="28" />
          </button>
        </div>
        <p class="contact-guide">
          按顺序拨打联系人。若暂时接不通，请返回后点“拨下一位”；无人接听时可直接拨打 120。
        </p>
        <div v-for="(contact, index) in emergencyContacts" :key="contact.phone" class="contact-editor">
          <span class="contact-order">{{ index + 1 }}</span>
          <div class="contact-editor-info">
            <strong>{{ contact.name }}</strong>
            <small>{{ contact.phone }}</small>
          </div>
          <div class="contact-editor-actions">
            <button type="button" :disabled="index === 0 || savingContacts" @click="moveEmergencyContact(index, -1)">上移</button>
            <button type="button" :disabled="index === emergencyContacts.length - 1 || savingContacts" @click="moveEmergencyContact(index, 1)">下移</button>
            <button type="button" class="contact-remove" :disabled="savingContacts" @click="removeEmergencyContact(index)">删除</button>
          </div>
        </div>
        <div class="contact-add">
          <label class="contact-field">
            联系人姓名
            <input v-model="newContactName" type="text" maxlength="40" placeholder="如：女儿" />
          </label>
          <label class="contact-field">
            手机号或座机号（含区号）
            <input v-model="newContactPhone" type="tel" inputmode="tel" placeholder="请输入号码" />
          </label>
          <button type="button" :disabled="savingContacts" @click="addEmergencyContact">
            {{ savingContacts ? '保存中…' : '添加联系人' }}
          </button>
        </div>
        <label class="field">
          <span class="field-label">康复医院联系电话</span>
          <input v-model="hospitalDraftPhone" type="tel" inputmode="tel" placeholder="请输入医院电话" />
        </label>
        <button class="btn-primary" type="button" @click="saveHospitalPhone">保存</button>
      </section>
    </div>

    <div v-if="privacyOpen" class="settings-mask" @click.self="privacyOpen = false">
      <section class="settings-panel privacy-panel" role="dialog" aria-modal="true" aria-labelledby="privacy-title">
        <div class="settings-head">
          <h2 id="privacy-title" class="settings-title">信息保密声明</h2>
          <button class="icon-btn" type="button" aria-label="关闭" @click="privacyOpen = false">
            <AppIcon name="close" :size="28" />
          </button>
        </div>
        <p class="privacy-copy">
          本平台按账号保存康复计划、打卡、心情、留言和紧急联系人，仅用于康复服务。
          优化建议提交后会关联当前账号并保存在平台服务端，仅用于改进平台。请勿填写密码等敏感资料。
        </p>
        <button class="btn-primary" type="button" @click="privacyOpen = false">我知道了</button>
      </section>
    </div>

    <div v-if="securityOpen" class="settings-mask" @click.self="securityOpen = false">
      <form
        class="settings-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="security-modal-title"
        @submit.prevent="onSaveSecurity"
      >
        <div class="settings-head">
          <h2 id="security-modal-title" class="settings-title">设置密保问题</h2>
          <button class="icon-btn" type="button" aria-label="关闭" @click="securityOpen = false">
            <AppIcon name="close" :size="28" />
          </button>
        </div>
        <p class="security-tip">
          忘记密码时需要回答此问题才能重置，请设置一个只有您知道的答案。
        </p>
        <label class="field">
          <span class="field-label">当前密码</span>
          <input
            v-model="sPassword"
            type="password"
            placeholder="请输入当前登录密码"
            autocomplete="current-password"
          />
        </label>
        <label class="field">
          <span class="field-label">密保问题</span>
          <select v-model="sQuestion">
            <option value="" disabled>请选择密保问题</option>
            <option v-for="q in SECURITY_QUESTIONS" :key="q" :value="q">{{ q }}</option>
          </select>
        </label>
        <label class="field">
          <span class="field-label">密保答案</span>
          <input v-model="sAnswer" type="text" placeholder="请填写答案（2-30 个字）" autocomplete="off" />
        </label>
        <button class="btn-primary" type="submit" :disabled="savingSecurity">
          {{ savingSecurity ? '保存中…' : '保存' }}
        </button>
        <button class="btn-cancel-lg" type="button" :disabled="savingSecurity" @click="securityOpen = false">
          取消
        </button>
      </form>
    </div>
  </main>
</template>

<style scoped>
.contact-editor {
  display: grid;
  grid-template-columns: 36px minmax(0, 1fr);
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  padding: 10px;
  border: 1px solid #e4e9e6;
  border-radius: 14px;
  background: #fafcfb;
}

.contact-order {
  width: 30px;
  height: 30px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--color-primary);
  color: #fff;
  font-weight: 700;
}

.contact-editor-info {
  display: grid;
  min-width: 0;
  overflow-wrap: anywhere;
}

.contact-editor-info small {
  color: var(--color-text-secondary);
  overflow-wrap: anywhere;
}

.contact-editor-actions {
  grid-column: 2;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
}

.contact-editor button {
  min-height: 40px;
  padding: 6px 4px;
  border: 1px solid #d5ddd8;
  border-radius: 10px;
  background: #fff;
  color: var(--color-text);
  font: inherit;
  font-size: clamp(14px, calc(var(--font-base) * 0.72), 18px);
}

.contact-editor button:disabled {
  opacity: 0.35;
}

.contact-editor .contact-remove {
  color: var(--color-danger);
  border-color: #eccaca;
}

.contact-add {
  display: grid;
  grid-template-columns: 1fr;
  gap: 8px;
  margin: 12px 0 18px;
}

.contact-field {
  display: grid;
  gap: 6px;
  color: var(--color-text-secondary);
  font-size: clamp(14px, calc(var(--font-base) * 0.72), 18px);
  line-height: 1.4;
}

.contact-add input {
  min-width: 0;
  height: 52px;
  padding: 0 10px;
  border: 1px solid #d7ded9;
  border-radius: 12px;
  font: inherit;
}

.contact-add button {
  min-height: 50px;
  padding: 8px 12px;
  border: none;
  border-radius: 12px;
  background: var(--color-primary);
  color: #fff;
  font: inherit;
  font-weight: 700;
}

.contact-guide {
  margin: 0 0 14px;
  padding: 12px;
  border-radius: 12px;
  background: #fff7e8;
  color: #775a28;
  font-size: var(--font-base);
  line-height: 1.6;
}

.emergency-primary {
  margin-top: 8px;
  background:
    radial-gradient(circle at 100% 0, rgba(189, 69, 69, 0.10), transparent 190px),
    #fff;
  border: 1px solid rgba(189, 69, 69, 0.14);
}

.emergency-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 12px;
}

.emergency-heading p {
  color: var(--color-text-secondary);
  font-size: var(--font-base);
}

.contact-edit {
  flex-shrink: 0;
  padding: 8px 12px;
  border: 1px solid var(--color-primary);
  border-radius: 12px;
  background: var(--color-primary-light);
  color: var(--color-primary);
  font-size: clamp(14px, calc(var(--font-base) * 0.72), 18px);
  font-weight: 700;
}

.emergency-contact {
  width: 100%;
  min-height: 84px;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border: none;
  border-radius: 18px;
  background: linear-gradient(135deg, #bd4545, #963636);
  color: #fff;
  font: inherit;
  text-align: left;
  text-decoration: none;
  box-shadow: 0 12px 26px rgba(189, 69, 69, 0.20);
}

.emergency-contact:disabled {
  background: #eceeed;
  color: var(--color-text-secondary);
  box-shadow: none;
}

.emergency-icon {
  width: 54px;
  height: 54px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.16);
}

.emergency-info {
  flex: 1;
  display: grid;
  gap: 3px;
  min-width: 0;
}

.emergency-info strong {
  font-size: var(--font-lg);
  overflow-wrap: anywhere;
}

.emergency-info small {
  font-size: var(--font-base);
  opacity: 0.88;
  overflow-wrap: anywhere;
}

.call-label {
  padding: 8px 10px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.16);
  font-size: clamp(14px, calc(var(--font-base) * 0.72), 18px);
  font-weight: 700;
}

.emergency-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-top: 10px;
}

.secondary-call {
  min-height: 72px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px;
  border: 1px solid #dce4df;
  border-radius: 16px;
  background: #fff;
  color: var(--color-text);
  font: inherit;
  text-align: left;
  text-decoration: none;
}

.secondary-call span {
  display: grid;
  min-width: 0;
  overflow-wrap: anywhere;
}

.secondary-call small {
  color: var(--color-text-secondary);
  font-size: clamp(14px, calc(var(--font-base) * 0.72), 18px);
  overflow-wrap: anywhere;
}

.secondary-call.ambulance {
  border-color: rgba(189, 69, 69, 0.24);
  background: #fff7f7;
  color: var(--color-danger);
}

.support-row,
.privacy-row {
  width: 100%;
  min-height: 68px;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 0;
  border: 0;
  border-bottom: 1px solid #edf0ee;
  background: transparent;
  color: var(--color-text);
  text-align: left;
  font-size: var(--font-base);
}

.support-icon {
  width: 44px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  border-radius: 14px;
  background: var(--color-primary-light);
  color: var(--color-primary);
}

.support-row > span:nth-child(2),
.feedback-text {
  flex: 1;
  display: grid;
  gap: 4px;
  min-width: 0;
}

.support-row small {
  color: var(--color-text-secondary);
}

.support-arrow {
  color: var(--color-text-secondary);
  font-size: clamp(22px, var(--font-lg), 30px);
}

.feedback-row {
  align-items: flex-start;
  padding: 16px 0;
}

.feedback-text textarea {
  width: 100%;
  margin-top: 6px;
  padding: 10px;
  border: 1px solid #d8dfdc;
  border-radius: 12px;
  font: inherit;
  resize: vertical;
}

.small-save {
  justify-self: end;
  padding: 8px 12px;
  border: 1px solid var(--color-primary);
  border-radius: 10px;
  background: var(--color-primary-light);
  color: var(--color-primary);
  font: inherit;
  font-weight: 700;
}

.privacy-row {
  color: var(--color-primary);
  font-weight: 700;
}

.privacy-row span:nth-child(2) {
  flex: 1;
}

.privacy-panel {
  padding-bottom: 24px;
}

.privacy-copy {
  margin: 12px 0 20px;
  color: var(--color-text-secondary);
  font-size: var(--font-base);
  line-height: 1.8;
}

.profile-card {
  background:
    radial-gradient(circle at 100% 0, rgba(57, 123, 90, 0.10), transparent 180px),
    #fff;
}

.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap; /* 大字模式下设置按钮换行而不是挤压标题 */
  gap: 8px 12px;
  padding-right: var(--gap);
}

.settings-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  border: 2px solid var(--color-primary);
  border-radius: var(--radius);
  background-color: transparent;
  color: var(--color-primary);
  font-size: var(--font-base);
  font-weight: 600;
  white-space: normal;
  flex-shrink: 0;
}

.settings-mask {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  background-color: rgba(0, 0, 0, 0.45);
}

.settings-panel {
  width: 100%;
  max-width: 560px;
  max-height: 85vh;
  overflow-y: auto;
  padding: 20px var(--gap) calc(var(--gap) + 8px);
  border-radius: 20px 20px 0 0;
  background-color: var(--color-card);
}

.settings-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.settings-title {
  font-size: var(--font-lg);
}

.icon-btn {
  padding: 4px;
  border: none;
  background: none;
  color: var(--color-text-secondary);
}

.setting-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 0;
  border-bottom: 1px solid #eee;
}

.setting-text {
  flex: 1;
}

.setting-name {
  margin-bottom: 4px;
  font-size: var(--font-base);
  font-weight: 600;
}

.setting-desc {
  font-size: var(--font-base);
  color: var(--color-text-secondary);
}

.switch {
  position: relative;
  flex-shrink: 0;
  width: 62px;
  height: 36px;
  border: none;
  border-radius: 18px;
  background-color: #c9c9c9;
}

.switch.on {
  background-color: var(--color-primary);
}

.switch-knob {
  position: absolute;
  top: 4px;
  left: 4px;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background-color: #fff;
  transition: left 0.2s;
}

.switch.on .switch-knob {
  left: 30px;
}

.settings-done {
  margin-top: 20px;
}

.security-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

/* 窄屏：文字与按钮上下堆叠，避免大字换行错乱 */
@media (max-width: 400px) {
  .security-row {
    flex-direction: column;
    align-items: stretch;
  }

  .security-row .btn-outline {
    width: 100%;
  }
}

.security-text {
  flex: 1;
}

.security-state {
  margin-bottom: 4px;
  font-size: var(--font-base);
  font-weight: 600;
}

.security-desc,
.security-tip {
  font-size: var(--font-base);
  color: var(--color-text-secondary);
}

.security-tip {
  margin-bottom: 20px;
}

.btn-outline {
  flex-shrink: 0;
  padding: 10px 20px;
  border: 2px solid var(--color-primary);
  border-radius: var(--radius);
  background-color: transparent;
  color: var(--color-primary);
  font-size: var(--font-base);
  font-weight: 600;
}

.field {
  display: block;
  margin-bottom: 20px;
}

.field-label {
  display: block;
  margin-bottom: 8px;
  font-size: var(--font-base);
  color: var(--color-text-secondary);
}

.field input,
.field select {
  width: 100%;
  height: var(--btn-height);
  padding: 0 16px;
  border: 2px solid #ddd;
  border-radius: var(--radius);
  background-color: #fff;
  color: var(--color-text);
  font-size: var(--font-lg);
}

.field input:focus,
.field select:focus {
  outline: none;
  border-color: var(--color-primary);
}

.btn-cancel-lg {
  display: block;
  width: 100%;
  height: var(--btn-height);
  margin-top: 12px;
  border: 2px solid #ccc;
  border-radius: var(--radius);
  background-color: transparent;
  color: var(--color-text-secondary);
  font-size: var(--font-base);
  font-weight: 600;
}

.btn-cancel-lg:disabled {
  opacity: 0.5;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  font-size: var(--font-lg);
}

.section-title .app-icon {
  color: var(--color-primary);
}

.profile-details {
  display: grid;
  gap: 12px;
  font-size: var(--font-base);
}

.profile-details div {
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap; /* 大字模式下值可以换行显示 */
  gap: 2px 12px;
}

.profile-details dt {
  flex-shrink: 0;
  color: var(--color-text-secondary);
}

.profile-details dd {
  font-weight: 600;
}

.error-message {
  color: var(--color-danger);
  font-size: var(--font-base);
}

.retry-button {
  margin-top: 12px;
}

.phone-not-configured {
  margin-bottom: 12px;
  color: var(--color-text-secondary);
  font-size: var(--font-base);
}

.emergency-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.btn-logout {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  height: var(--btn-height);
  border: 2px solid var(--color-text-secondary);
  border-radius: var(--radius);
  background: #fff;
  color: var(--color-text-secondary);
  font-size: var(--font-lg);
}
</style>
