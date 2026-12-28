import { env } from '../config/env.js'
import { logger } from '../config/logger.js'

export async function sendTransactionalEmail(input: {
  to: string
  subject: string
  html: string
}): Promise<{ sent: boolean; provider: 'resend' | 'dev_preview'; id?: string }> {
  if (!env.RESEND_API_KEY) {
    logger.info({ to: input.to, subject: input.subject }, 'Email preview (RESEND_API_KEY not set)')
    return { sent: false, provider: 'dev_preview' }
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: env.EMAIL_FROM,
      to: [input.to],
      subject: input.subject,
      html: input.html,
    }),
  })
  if (!res.ok) {
    logger.warn({ status: res.status, to: input.to }, 'Resend email failed')
    return { sent: false, provider: 'resend' }
  }
  const json = (await res.json()) as { id?: string }
  return { sent: true, provider: 'resend', id: json.id }
}
