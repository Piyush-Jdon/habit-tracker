'use client'

import React, { useState, useEffect, useMemo } from 'react'
import { X, Flame, Shield, Trash2, Save, CalendarDays } from 'lucide-react'
import { sounds } from '@/utils/sound'
import { triggerHaptic } from '@/utils/haptics'

const CATEGORIES = ['General', 'Fitness', 'Productivity', 'Mindset', 'Health']
const DAYS = [
  { day: 0, label: 'S' },
  { day: 1, label: 'M' },
  { day: 2, label: 'T' },
  { day: 3, label: 'W' },
  { day: 4, label: 'T' },
  { day: 5, label: 'F' },
  { day: 6, label: 'S' },
]

interface HabitDetailDrawerProps {
  habit: any | null
  logs: any[]
  freezesAvailable: number
  onClose: () => void
  onSaveEdit: (
    habitId: string,
    updates: {
      title: string
      category: string
      target_value: number
      unit: string | null
      frequency_days: number[]
    }
  ) => Promise<boolean>
  onArchive: (habitId: string) => Promise<void>
  onRepairStreak: (habitId: string) => Promise<boolean>
}

export default function HabitDetailDrawer({
  habit,
  logs,
  freezesAvailable,
  onClose,
  onSaveEdit,
  onArchive,
  onRepairStreak,
}: HabitDetailDrawerProps) {
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('General')
  const [targetInput, setTargetInput] = useState('1')
  const [unit, setUnit] = useState('')
  const [frequencyDays, setFrequencyDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6])
  const [saving, setSaving] = useState(false)
  const [repairing, setRepairing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!habit) return
    setTitle(habit.title || habit.name || '')
    setCategory(habit.category || 'General')
    setTargetInput(String(habit.target_value ?? 1))
    setUnit(habit.unit || '')
    const days = Array.isArray(habit.frequency_days) && habit.frequency_days.length > 0
      ? habit.frequency_days
      : [0, 1, 2, 3, 4, 5, 6]
    setFrequencyDays(days)
    setError(null)
  }, [habit])

  const habitLogs = useMemo(() => {
    if (!habit) return []
    return logs.filter((l) => l.habit_id === habit.id)
  }, [habit, logs])

  const last60Days = useMemo(() => {
    const items: { dateStr: string; status: string; isScheduled: boolean }[] = []
    const activeDays = new Set(frequencyDays)

    for (let i = 59; i >= 0; i--) {
      const d = new Date()
      d.setDate(d.getDate() - i)
      const year = d.getFullYear()
      const month = String(d.getMonth() + 1).padStart(2, '0')
      const day = String(d.getDate()).padStart(2, '0')
      const dateStr = `${year}-${month}-${day}`
      const isScheduled = activeDays.has(d.getDay())
      const log = habitLogs.find((l) => l.log_date === dateStr)
      items.push({
        dateStr,
        status: log?.status || 'none',
        isScheduled,
      })
    }
    return items
  }, [frequencyDays, habitLogs])

  const consistencyPct = useMemo(() => {
    const scheduled = last60Days.filter((d) => d.isScheduled)
    if (scheduled.length === 0) return 0
    const hits = scheduled.filter((d) => d.status === 'completed' || d.status === 'frozen').length
    return Math.round((hits / scheduled.length) * 100)
  }, [last60Days])

  if (!habit) return null

  const isNegative = habit.habit_type === 'negative'
  const isQuantifiable = Number(habit.target_value ?? 1) > 1 && !isNegative
  const streak = Number(habit.current_streak ?? 0)
  const bestStreak = Number(habit.longest_streak ?? 0)

  const toggleDay = (day: number) => {
    setFrequencyDays((prev) => {
      if (prev.includes(day)) {
        if (prev.length === 1) return prev // Keep at least 1 active day
        return prev.filter((d) => d !== day)
      }
      return [...prev, day].sort((a, b) => a - b)
    })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmedTitle = title.trim()
    if (!trimmedTitle) {
      setError('Habit name is required.')
      return
    }

    let nextTarget = 1
    let nextUnit: string | null = isNegative ? 'slip' : null

    if (isQuantifiable) {
      if (!/^\d+$/.test(targetInput.trim())) {
        setError('Target must be a whole number between 1 and 10,000.')
        return
      }
      const parsed = Number(targetInput.trim())
      if (parsed < 1 || parsed > 10000) {
        setError('Target must be between 1 and 10,000.')
        return
      }
      nextTarget = parsed
      nextUnit = unit.trim().slice(0, 20) || null
    }

    setSaving(true)
    setError(null)
    const ok = await onSaveEdit(habit.id, {
      title: trimmedTitle.slice(0, 60),
      category,
      target_value: nextTarget,
      unit: nextUnit,
      frequency_days: frequencyDays,
    })
    setSaving(false)

    if (ok) {
      sounds.playPop()
      triggerHaptic('light')
      onClose()
    }
  }

  const handleRepair = async () => {
    if (repairing || freezesAvailable <= 0) return
    setRepairing(true)
    const ok = await onRepairStreak(habit.id)
    setRepairing(false)
    if (ok) {
      sounds.playSuccess()
      triggerHaptic('success')
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/80 backdrop-blur-sm">
      <div className="fixed inset-0" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md max-h-[88vh] overflow-y-auto bg-slate-900 border border-slate-800 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-5 animate-fadeIn">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
              {isNegative ? 'Abstinence Habit' : isQuantifiable ? 'Quantifiable Habit' : 'Standard Habit'}
            </p>
            <h3 className="text-base font-bold text-slate-100">{habit.title || habit.name}</h3>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Metrics Row */}
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5">
            <p className="text-[10px] text-slate-400">Streak</p>
            <p className="text-sm font-bold text-amber-300 flex items-center justify-center gap-1 mt-0.5">
              <Flame className="w-3.5 h-3.5" /> {streak}d
            </p>
          </div>
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5">
            <p className="text-[10px] text-slate-400">Best</p>
            <p className="text-sm font-bold text-slate-100 mt-0.5">{bestStreak}d</p>
          </div>
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5">
            <p className="text-[10px] text-slate-400">60d Rate</p>
            <p className="text-sm font-bold text-emerald-400 mt-0.5">{consistencyPct}%</p>
          </div>
        </div>

        {/* Streak Freeze Repair Banner */}
        {streak === 0 && bestStreak > 0 && (
          <div className="flex items-center justify-between gap-3 bg-cyan-950/30 border border-cyan-800/50 rounded-xl p-3">
            <div className="text-xs text-cyan-200">
              <p className="font-semibold">Repair Streak</p>
              <p className="text-[11px] text-cyan-300/80">Spend 1 freeze ({freezesAvailable} left) to restart at 1d.</p>
            </div>
            <button
              type="button"
              disabled={freezesAvailable <= 0 || repairing}
              onClick={handleRepair}
              className="shrink-0 flex items-center gap-1 px-3 py-1.5 rounded-lg bg-cyan-400 text-slate-950 text-xs font-bold disabled:opacity-40"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>{repairing ? 'Fixing...' : 'Repair'}</span>
            </button>
          </div>
        )}

        {/* 60-Day Per-Habit Grid */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-medium text-slate-300 flex items-center gap-1.5">
              <CalendarDays className="w-3.5 h-3.5 text-emerald-400" />
              60-Day History
            </span>
            <div className="flex items-center gap-2 text-[10px]">
              <span className="flex items-center gap-1"><i className="w-2 h-2 rounded-sm bg-emerald-400 inline-block" />Done</span>
              <span className="flex items-center gap-1"><i className="w-2 h-2 rounded-sm bg-cyan-400 inline-block" />Frozen</span>
              <span className="flex items-center gap-1"><i className="w-2 h-2 rounded-sm bg-rose-500 inline-block" />Slip</span>
            </div>
          </div>
          <div className="grid grid-cols-15 gap-1 bg-slate-950 border border-slate-800 rounded-xl p-2.5">
            {last60Days.map((item) => {
              const color =
                item.status === 'completed'
                  ? 'bg-emerald-400'
                  : item.status === 'frozen'
                  ? 'bg-cyan-400'
                  : item.status === 'missed'
                  ? 'bg-rose-500'
                  : item.isScheduled
                  ? 'bg-slate-800'
                  : 'bg-slate-900/50 border border-slate-800/40'
              return <div key={item.dateStr} title={`${item.dateStr}: ${item.status}`} className={`h-2.5 rounded-[2px] ${color}`} />
            })}
          </div>
        </div>

        {/* Edit Form */}
        <form onSubmit={handleSubmit} className="space-y-3.5 border-t border-slate-800 pt-4">
          {error && (
            <div className="p-2 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Habit Name</label>
            <input
              type="text"
              maxLength={60}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-sm text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">Category</label>
            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`text-xs px-2.5 py-1 rounded-lg border ${
                    category === cat
                      ? 'bg-slate-100 text-slate-900 border-white font-medium'
                      : 'bg-slate-950 text-slate-400 border-slate-800'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">Repeat Days</label>
            <div className="grid grid-cols-7 gap-1.5">
              {DAYS.map(({ day, label }) => {
                const active = frequencyDays.includes(day)
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => toggleDay(day)}
                    className={`py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                      active
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                        : 'bg-slate-950 border-slate-800 text-slate-500'
                    }`}
                  >
                    {label}
                  </button>
                )
              })}
            </div>
          </div>

          {isQuantifiable && (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Daily Target</label>
                <input
                  type="number"
                  min={1}
                  max={10000}
                  value={targetInput}
                  onChange={(e) => setTargetInput(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-100"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Unit</label>
                <input
                  type="text"
                  maxLength={20}
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-100"
                />
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 pt-2">
            <button
              type="button"
              onClick={async () => {
                onClose()
                await onArchive(habit.id)
              }}
              className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-300 text-xs font-semibold"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Archive</span>
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : 'Save Changes'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}