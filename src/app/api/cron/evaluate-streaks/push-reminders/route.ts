import { NextRequest, NextResponse } from 'next/server'
import { createRequire } from 'module'
import { createClient } from '@supabase/supabase-js'

const require = createRequire(import.meta.url)
const webpush = require('web-push') as typeof import('web-push')

function getLocalParts(timeZone: string) {
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      hour12: false,
      weekday: 'short',
    })
    const parts = formatter.formatToParts(new Date())
    const map = Object.fromEntries(parts.map((p) => [p.type, p.value]))
    const weekdayMap: Record<string, number> = {
      Sun: 0,
      Mon: 1,
      Tue: 2,
      Wed: 3,
      Thu: 4,
      Fri: 5,
      Sat: 6,
    }
    return {
      dateStr: `${map.year}-${map.month}-${map.day}`,
      hour: Number(map.hour ?? 0),
      dow: weekdayMap[map.weekday ?? 'Sun'] ?? 0,
    }
  } catch {
    const now = new Date()
    return {
      dateStr: now.toISOString().slice(0, 10),
      hour: now.getUTCHours(),
      dow: now.getUTCDay(),
    }
  }
}

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('authorization')
  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
  const privateKey = process.env.VAPID_PRIVATE_KEY
  const subject = process.env.VAPID_SUBJECT || 'mailto:support@emberly.app'
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!publicKey || !privateKey || !supabaseUrl || !serviceKey) {
    return NextResponse.json({ error: 'Missing push or Supabase admin env vars' }, { status: 500 })
  }

  webpush.setVapidDetails(subject, publicKey, privateKey)
  const admin = createClient(supabaseUrl, serviceKey)

  const { data: subs, error: subError } = await admin
    .from('push_subscriptions')
    .select('id, user_id, endpoint, p256dh, auth')

  if (subError) {
    return NextResponse.json({ error: subError.message }, { status: 500 })
  }

  const userIds = Array.from(new Set((subs || []).map((s) => s.user_id)))
  if (userIds.length === 0) {
    return NextResponse.json({ sent: 0, cleaned: 0 })
  }

  const { data: profiles } = await admin
    .from('profiles')
    .select('id, timezone')
    .in('id', userIds)

  const { data: habits } = await admin
    .from('habits')
    .select('id, user_id, frequency_days')
    .in('user_id', userIds)
    .eq('is_archived', false)

  const tzMap = new Map((profiles || []).map((p) => [p.id, p.timezone || 'UTC']))
  let sent = 0
  let cleaned = 0

  for (const sub of subs || []) {
    const tz = tzMap.get(sub.user_id) || 'UTC'
    const { dateStr, hour, dow } = getLocalParts(tz)

    const scheduledHabits = (habits || []).filter((h) => {
      if (h.user_id !== sub.user_id) return false
      const days = Array.isArray(h.frequency_days) && h.frequency_days.length > 0
        ? h.frequency_days
        : [0, 1, 2, 3, 4, 5, 6]
      return days.includes(dow)
    })

    if (scheduledHabits.length === 0) continue

    const { data: logs } = await admin
      .from('habit_logs')
      .select('habit_id, status')
      .eq('user_id', sub.user_id)
      .eq('log_date', dateStr)

    const completedSet = new Set(
      (logs || []).filter((l) => l.status === 'completed').map((l) => l.habit_id)
    )
    const remaining = scheduledHabits.filter((h) => !completedSet.has(h.id)).length

    let message: { title: string; body: string; tag: string } | null = null
    if (hour === 8 || hour === 9) {
      message = {
        title: 'Emberly Morning Spark',
        body:
          remaining > 0
            ? `${remaining} habit${remaining === 1 ? '' : 's'} queued today. Keep your flame alive.`
            : 'All scheduled habits are already done today.',
        tag: `morning-${dateStr}`,
      }
    } else if (hour === 21 && remaining > 0) {
      message = {
        title: 'Emberly Streak Rescue',
        body: `${remaining} habit${remaining === 1 ? '' : 's'} still open before midnight. Check in to protect your streak.`,
        tag: `rescue-${dateStr}`,
      }
    }

    if (!message) continue

    try {
      await webpush.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: { p256dh: sub.p256dh, auth: sub.auth },
        },
        JSON.stringify({ ...message, url: '/' })
      )
      sent += 1
    } catch (err: any) {
      if (err?.statusCode === 404 || err?.statusCode === 410) {
        await admin.from('push_subscriptions').delete().eq('id', sub.id)
        cleaned += 1
      }
    }
  }

  return NextResponse.json({ sent, cleaned })
}