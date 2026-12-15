// Optional email alert for new enquiries via Resend (https://resend.com).
// Set RESEND_API_KEY, NOTIFY_EMAIL (who receives alerts) and NOTIFY_FROM (a verified sender).
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

export async function notifyNewEnquiry(e) {
  const { RESEND_API_KEY: key, NOTIFY_EMAIL: to, NOTIFY_FROM: from } = process.env
  if (!key || !to || !from) return
  const rows = [['Name', e.fullName], ['Company', e.company], ['Email', e.email], ['Phone', e.phone], ['Service', e.serviceName],
    ['Location', e.location], ['Preferred date', e.preferredDate], ['Frequency', e.frequency], ['Requirements', e.requirements]]
  const html = `<h2>New cleaning enquiry #${e.id}</h2><table cellpadding="6">${rows.filter(([, v]) => v)
    .map(([k, v]) => `<tr><td><b>${esc(k)}</b></td><td>${esc(v).replace(/\n/g, '<br>')}</td></tr>`).join('')}</table>`
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to: to.split(',').map((s) => s.trim()), reply_to: e.email, subject: `New enquiry: ${e.serviceName} – ${e.fullName}`, html }),
  })
  if (!res.ok) throw new Error(`Resend responded ${res.status}`)
}
