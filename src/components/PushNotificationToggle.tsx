'use client'

import React, { useEffect, useState } from 'react'
import { Bell, BellOff } from 'lucide-react'

interface PushNotificationToggleProps {
  onNotify?: (message: string, tone?: 'info' | 'success' | 'warning') => void
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = window.atob(base64)
  const outputArray = new Uint8Array(rawData.length)
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i)
  }
  return outputArray
}

export default function PushNotificationToggle({ onNotify }: PushNotificationToggleProps) {
  const [supported, setSupported] = useState(false)
  const [enabled, setEnabled] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const isSupported =
      typeof window !== 'undefined' &&
      'serviceWorker' in navigator &&
      'PushManager' in window &&
      'Notification' in window

    setSupported(isSupported)
    if (!isSupported) return

    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => setEnabled(Boolean(sub)))
      .catch(() => setEnabled(false))
  }, [])

  if (!supported) return null

  const handleToggle = async () => {
    if (busy) return
    setBusy(true)

    try {
      const registration = await navigator.serviceWorker.ready
      const existing = await registration.pushManager.getSubscription()

      if (existing) {
        await fetch('/api/push/subscribe', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint: existing.endpoint }),
        })
        await existing.unsubscribe()
        setEnabled(false)
        onNotify?.('Push reminders paused.', 'info')
        return
      }

      const permission = await Notification.requestPermission()
      if (permission !== 'granted') {
        onNotify?.('Notification permission was not granted.', 'warning')
        return
      }

      const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
      if (!vapidPublicKey) {
        onNotify?.('Missing VAPID public key in environment.', 'warning')
        return
      }

      const applicationServerKey = urlBase64ToUint8Array(vapidPublicKey) as unknown as BufferSource
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey,
      })

      const res = await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subscription: subscription.toJSON() }),
      })

      if (!res.ok) {
        throw new Error('Failed to save push subscription.')
      }

      setEnabled(true)
      onNotify?.('Push reminders enabled for Emberly.', 'success')
    } catch (err: any) {
      onNotify?.(err?.message || 'Could not update push reminders.', 'warning')
    } finally {
      setBusy(false)
    }
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      disabled={busy}
      title={enabled ? 'Push Reminders Active' : 'Enable Push Reminders'}
      className={`p-1.5 rounded-lg border transition-all disabled:opacity-50 ${
        enabled
          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
          : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
      }`}
    >
      {enabled ? <Bell className="w-4 h-4" /> : <BellOff className="w-4 h-4" />}
    </button>
  )
}