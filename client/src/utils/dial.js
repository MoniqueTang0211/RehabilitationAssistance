// 生成手机系统拨号链接；桌面浏览器通常没有可处理 tel: 的拨号应用
export function telHref(phoneNumber) {
  if (typeof phoneNumber !== 'string' || !phoneNumber.trim()) {
    return ''
  }

  const phone = phoneNumber.trim()
  if (!/^\+?[0-9\s()-]{3,20}$/.test(phone)) {
    return ''
  }

  const normalizedPhone = phone.replace(/[\s()-]/g, '')
  return `tel:${normalizedPhone}`
}

// 用法：dial('120')；由用户点击触发系统拨号盘
export function dial(phoneNumber) {
  const href = telHref(phoneNumber)
  if (!href) {
    throw new Error('紧急求助电话号码未设置或格式不正确')
  }
  window.location.href = href
}
