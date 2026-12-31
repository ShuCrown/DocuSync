interface MailEnv {
  MAIL_SERVICE_URL?: string
  MAIL_SERVICE_KEY?: string
}

/** Send via the shared Node mail-service, using the same contract as SnapTag. */
async function send(env: MailEnv, to: string, subject: string, html: string): Promise<void> {
  const url = env.MAIL_SERVICE_URL
  if (!url) throw new Error('MAIL_SERVICE_NOT_CONFIGURED')

  const res = await fetch(url.replace(/\/$/, '') + '/send', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(env.MAIL_SERVICE_KEY ? { 'X-Api-Key': env.MAIL_SERVICE_KEY } : {}),
    },
    body: JSON.stringify({ to, subject, html }),
  })

  if (!res.ok) {
    const detail = (await res.text()).slice(0, 200)
    console.error(`[mailer] Failed to send email: ${res.status} ${detail}`)
    throw new Error(`MAIL_SERVICE_FAILED:${res.status}:${detail}`)
  }
}

export async function sendBindEmail(
  env: MailEnv,
  email: string,
  code: string,
): Promise<void> {
  await send(
    env,
    email,
    'DocuSync 绑定邮箱',
    `<p>你的验证码：</p><p style="font-size:24px;font-weight:bold;letter-spacing:4px">${code}</p><p>10 分钟内有效。如非本人操作，请忽略。</p>`,
  )
}

export async function sendRecoveryEmail(
  env: MailEnv,
  email: string,
  code: string,
): Promise<void> {
  await send(
    env,
    email,
    'DocuSync 恢复文档历史',
    `<p>你的验证码：</p><p style="font-size:24px;font-weight:bold;letter-spacing:4px">${code}</p><p>10 分钟内有效。如非本人操作，请忽略。</p>`,
  )
}
