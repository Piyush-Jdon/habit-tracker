'use client'

import React, { useState, useEffect } from 'react'
import { X, CheckCircle2, Ban } from 'lucide-react'

interface NewHabitModalProps {
  isOpen: boolean
  initialCategory?: string
  onClose: () => void
  onSave: (habit: any) => Promise<{ success: boolean; error?: string }>
}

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

export default function NewHabitModal({
  isOpen,
  initialCategory = 'General',
  onClose,
  onSave,
}: NewHabitModalProps) {
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState(initialCategory)
  const [habitType, setHabitType] = useState<'positive' | 'negative'>('positive')
  const [isQuantifiable, setIsQuantifiable] = useState(false)
  const [targetInput, setTargetInput] = useState('1')
  const [unit, setUnit] = useState('')
  const [frequencyDays, setFrequencyDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6])
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  useEffect(() => {
    if (isOpen) {
      setCategory(initialCategory)
      setFormError(null)
    }
  }, [isOpen, initialCategory])

  if (!isOpen) return null

  const toggleDay = (day: number) => {
    setFrequencyDays((prev) => {
      if (prev.includes(day)) {
        if (prev.length === 1) return prev
        return prev.filter((d) => d !== day)
      }
      return [...prev, day].sort((a, b) => a - b)
    })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    const trimmedTitle = title.trim()
    if (!trimmedTitle) {
      setFormError('Please enter a habit name.')
      return
    }
    if (trimmedTitle.length > 60) {
      setFormError('Habit name must be 60 characters or fewer.')
      return
    }

    let finalTarget = 1
    let finalUnit: string | null = null

    if (habitType === 'negative') {
      finalTarget = 1
      finalUnit = 'slip'
    } else if (isQuantifiable) {
      const trimmedTarget = targetInput.trim()
      if (!/^\d+$/.test(trimmedTarget)) {
        setFormError('Target must be a whole number between 1 and 10,000.')
        return
      }
      const parsedTarget = Number(trimmedTarget)
      if (!Number.isInteger(parsedTarget) || parsedTarget < 1 || parsedTarget > 10000) {
        setFormError('Target must be a whole number between 1 and 10,000.')
        return
      }
      finalTarget = parsedTarget
      const trimmedUnit = unit.trim()
      if (trimmedUnit.length > 20) {
        setFormError('Unit must be 20 characters or fewer.')
        return
      }
      finalUnit = trimmedUnit || null
    }

    setSubmitting(true)
    setFormError(null)

    const result = await onSave({
      title: trimmedTitle,
      category,
      habit_type: habitType,
      target_value: finalTarget,
      unit: finalUnit,
      frequency_days: frequencyDays,
    })

    setSubmitting(false)

    if (result.success) {
      setTitle('')
      setCategory(initialCategory)
      setHabitType('positive')
      setIsQuantifiable(false)
      setTargetInput('1')
      setUnit('')
      setFrequencyDays([0, 1, 2, 3, 4, 5, 6])
      onClose()
    } else {
      setFormError(result.error || 'Failed to create habit.')
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
      <div className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
          <h3 className="text-base font-semibold text-slate-100">Create New Habit</h3>
          <button
            onClick={() => {
              setFormError(null)
              onClose()
            }}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {formError && (
          <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-medium text-slate-400">Habit Name</label>
              <span className="text-[10px] text-slate-500">{title.length}/60</span>
            </div>
            <input
              type="text"
              required
              maxLength={60}
              placeholder={habitType === 'positive' ? 'e.g. Morning Run' : 'e.g. No Sugary Drinks'}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">Habit Goal Type</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setHabitType('positive')
                  setIsQuantifiable(false)
                }}
                className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-medium border transition-all ${
                  habitType === 'positive'
                    ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'
                    : 'bg-slate-950 border-slate-800 text-slate-400'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Build Habit
              </button>
              <button
                type="button"
                onClick={() => {
                  setHabitType('negative')
                  setIsQuantifiable(false)
                }}
                className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-medium border transition-all ${
                  habitType === 'negative'
                    ? 'bg-rose-500/10 border-rose-500/40 text-rose-300'
                    : 'bg-slate-950 border-slate-800 text-slate-400'
                }`}
              >
                <Ban className="w-3.5 h-3.5" />
                Quit / Abstain
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">Category</label>
            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`text-xs px-2.5 py-1 rounded-lg border transition-all ${
                    category === cat
                      ? 'bg-slate-100 text-slate-900 border-white font-medium'
                      : 'bg-slate-950 text-slate-400 border-slate-800 hover:border-slate-700'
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

          {habitType === 'positive' && (
            <div className="space-y-3 pt-1">
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isQuantifiable}
                  onChange={(e) => setIsQuantifiable(e.target.checked)}
                  className="rounded bg-slate-950 border-slate-800 text-emerald-500 focus:ring-0"
                />
                <span>Quantifiable Target (e.g. pages, ml, mins)</span>
              </label>

              {isQuantifiable && (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Target (1–10,000)</label>
                    <input
                      type="number"
                      min={1}
                      max={10000}
                      step={1}
                      inputMode="numeric"
                      value={targetInput}
                      onChange={(e) => setTargetInput(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Unit (max 20)</label>
                    <input
                      type="text"
                      maxLength={20}
                      placeholder="e.g. ml, mins"
                      value={unit}
                      onChange={(e) => setUnit(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-100"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold py-2.5 rounded-xl text-sm transition-all disabled:opacity-50"
            >
              {submitting ? 'Creating...' : 'Create Habit'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}