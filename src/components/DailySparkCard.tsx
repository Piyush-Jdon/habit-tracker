'use client'

import React from 'react'
import { Flame, Sparkles, BatteryCharging, Smile } from 'lucide-react'

export type MoodValue = 'unstoppable' | 'steady' | 'recharging'

interface DailySparkCardProps {
  today: string
  xp: number
  level: number
  mood: MoodValue | null
  yesterdayCompleted: number
  yesterdayTotal: number
  onSelectMood: (mood: MoodValue) => Promise<void>
  savingMood?: boolean
}

const SPARK_QUOTES = [
  'Small embers kept alive every day outlast sudden wildfires.',
  'Protect the floor today; momentum takes care of the ceiling.',
  'Consistency is a vote for the identity you are building.',
  'One clean check-in beats an hour of planning.',
  'Your future self only asks that you show up once today.',
  'Quiet discipline compounds faster than loud resolutions.',
  'Don’t negotiate with the habit—just start the first minute.',
]

function getRankMeta(level: number) {
  if (level >= 10) return { rank: 'Unstoppable', aura: 'Plasma Cyan Aura' }
  if (level >= 5) return { rank: 'Trailblazer', aura: 'Solar Ember Aura' }
  if (level >= 3) return { rank: 'Kindler', aura: 'Warm Glow Aura' }
  return { rank: 'Spark', aura: 'Starter Flame' }
}

const MOODS: { value: MoodValue; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { value: 'unstoppable', label: 'Unstoppable', icon: Flame },
  { value: 'steady', label: 'Steady', icon: Smile },
  { value: 'recharging', label: 'Recharging', icon: BatteryCharging },
]

export default function DailySparkCard({
  today,
  xp,
  level,
  mood,
  yesterdayCompleted,
  yesterdayTotal,
  onSelectMood,
  savingMood = false,
}: DailySparkCardProps) {
  const daySeed = today
    ? today.split('-').reduce((acc, part) => acc + Number(part || 0), 0)
    : 0
  const quote = SPARK_QUOTES[daySeed % SPARK_QUOTES.length]
  const rankMeta = getRankMeta(level)
  const xpIntoLevel = xp % 100
  const xpPercent = Math.min(100, Math.round((xpIntoLevel / 100) * 100))

  return (
    <section className="rounded-2xl bg-slate-900/80 border border-slate-800/80 p-4 space-y-3.5">
      {/* Top Row: Spark Quote + Rank Pill */}
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Daily Spark</span>
          </div>
          <p className="text-xs text-slate-200 leading-relaxed">&ldquo;{quote}&rdquo;</p>
        </div>
        <div className="shrink-0 text-right bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5">
          <p className="text-[10px] font-bold text-amber-300">Lvl {level} • {rankMeta.rank}</p>
          <p className="text-[9px] text-slate-500">{rankMeta.aura}</p>
        </div>
      </div>

      {/* XP Bar + Yesterday Recap */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px] text-slate-400">
          <span>
            Yesterday:{' '}
            <strong className="text-slate-200">
              {yesterdayTotal > 0 ? `${yesterdayCompleted}/${yesterdayTotal} done` : 'Fresh start'}
            </strong>
          </span>
          <span className="font-semibold text-emerald-300">{xp} XP ({xpIntoLevel}/100)</span>
        </div>
        <div className="w-full h-1.5 bg-slate-950 rounded-full overflow-hidden border border-slate-800">
          <div
            className="h-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-500"
            style={{ width: `${xpPercent}%` }}
          />
        </div>
      </div>

      {/* 1-Tap Mood Check-In */}
      <div className="pt-1 border-t border-slate-800/70">
        <p className="text-[11px] text-slate-400 mb-2">How&apos;s your energy today?</p>
        <div className="grid grid-cols-3 gap-1.5">
          {MOODS.map(({ value, label, icon: Icon }) => {
            const active = mood === value
            return (
              <button
                key={value}
                type="button"
                disabled={savingMood}
                onClick={() => onSelectMood(value)}
                className={`flex items-center justify-center gap-1 py-1.5 px-2 rounded-xl text-[11px] font-medium border transition-all active:scale-95 ${
                  active
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                <Icon className="w-3 h-3 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            )
          })}
        </div>
      </div>
    </section>
  )
}