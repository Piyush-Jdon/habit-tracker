'use client'

import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react'
import { createClient } from '@/utils/supabase/client'
import { Shield, Plus, LogOut, Zap, Award, CheckCircle2, AlertTriangle, Info } from 'lucide-react'
import confetti from 'canvas-confetti'
import HabitCard from '@/components/HabitCard'
import HabitDetailDrawer from '@/components/HabitDetailDrawer'
import Heatmap from '@/components/Heatmap'
import DailyProgressBar from '@/components/DailyProgressBar'
import DailySparkCard, { type MoodValue } from '@/components/DailySparkCard'
import NewHabitModal from '@/components/NewHabitModal'
import UpgradeModal from '@/components/UpgradeModal'
import { sounds } from '@/utils/sound'
import PushNotificationToggle from '@/components/PushNotificationToggle'
import type { AuthChangeEvent, Session } from '@supabase/supabase-js'

const CATEGORIES = ['All', 'General', 'Fitness', 'Productivity', 'Mindset', 'Health']
const FREE_HABIT_LIMIT = 5

type ToastTone = 'info' | 'success' | 'warning'

function getLocalTodayDate(): string {
  const d = new Date()
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function getLocalOffsetDate(daysOffset: number, baseDateStr?: string): string {
  const base = baseDateStr
    ? (() => {
        const [y, m, day] = baseDateStr.split('-').map(Number)
        return new Date(y, (m || 1) - 1, day || 1)
      })()
    : new Date()
  base.setDate(base.getDate() + daysOffset)
  const year = base.getFullYear()
  const month = String(base.getMonth() + 1).padStart(2, '0')
  const day = String(base.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function isHabitScheduledForDay(habit: any, dayOfWeek: number): boolean {
  const days = habit?.frequency_days
  if (!Array.isArray(days) || days.length === 0) return true
  return days.includes(dayOfWeek)
}

export default function Home() {
  const [user, setUser] = useState<any>(null)
  const [profile, setProfile] = useState<any>(null)
  const [habits, setHabits] = useState<any[]>([])
  const [logs, setLogs] = useState<any[]>([])
  const [todayMood, setTodayMood] = useState<MoodValue | null>(null)
  const [savingMood, setSavingMood] = useState(false)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isUpgradeOpen, setIsUpgradeOpen] = useState(false)
  const [selectedHabitId, setSelectedHabitId] = useState<string | null>(null)
  const [showAllDays, setShowAllDays] = useState(false)
  const [loading, setLoading] = useState(true)
  const [today, setToday] = useState<string>('')
  const [todayDow, setTodayDow] = useState<number | null>(null)
  const [selectedCategory, setSelectedCategory] = useState<string>('All')
  const [milestoneMessage, setMilestoneMessage] = useState<string | null>(null)
  const [toast, setToast] = useState<{ text: string; tone: ToastTone } | null>(null)

  const hasCelebrated100Ref = useRef(false)
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const supabase = useMemo(() => createClient(), [])

  const showToast = useCallback((text: string, tone: ToastTone = 'info') => {
    setToast({ text, tone })
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    toastTimerRef.current = setTimeout(() => {
      setToast(null)
    }, 3500)
  }, [])

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    }
  }, [])

  useEffect(() => {
    const now = new Date()
    setToday(getLocalTodayDate())
    setTodayDow(now.getDay())
  }, [])

  const loadData = useCallback(async (userId: string, currentDate: string) => {
    if (!currentDate) return

    const detectedTz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
    await supabase.from('profiles').update({ timezone: detectedTz }).eq('id', userId)

    await supabase.rpc('evaluate_daily_streak_freezes', { p_today: currentDate })

    const { data: profileData } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single()
    setProfile(profileData)

    const { data: habitData } = await supabase
      .from('habits')
      .select('*')
      .eq('user_id', userId)
      .eq('is_archived', false)
      .order('created_at', { ascending: true })
    setHabits(habitData || [])

    const { data: logData } = await supabase
      .from('habit_logs')
      .select('*')
      .eq('user_id', userId)
    setLogs(logData || [])

    const { data: moodRow } = await supabase
      .from('daily_moods')
      .select('mood')
      .eq('user_id', userId)
      .eq('log_date', currentDate)
      .maybeSingle()
    setTodayMood((moodRow?.mood as MoodValue) || null)
  }, [supabase])

  useEffect(() => {
    if (!today) return
    let active = true

    const failSafeTimer = window.setTimeout(() => {
      if (active) setLoading(false)
    }, 4000)

    const withTimeout = async <T,>(promise: Promise<T>, ms: number): Promise<T | undefined> => {
      return await Promise.race([
        promise,
        new Promise<undefined>((resolve) => window.setTimeout(() => resolve(undefined), ms)),
      ])
    }

    const init = async () => {
        try {
          type AuthUserResponse = Awaited<ReturnType<typeof supabase.auth.getUser>>
          const authResult = await Promise.race<AuthUserResponse | undefined>([
            supabase.auth.getUser(),
            new Promise<undefined>((resolve) => window.setTimeout(() => resolve(undefined), 3500)),
          ])
          if (!active) return

          if (!authResult || authResult.error) {
            setUser(null)
            return
          }

          const currentUser = authResult.data.user
          setUser(currentUser)

          if (currentUser) {
            await withTimeout(loadData(currentUser.id, today), 5000)
          }
        } catch (err) {
          console.error('Auth init failed:', err)
        } finally {
          window.clearTimeout(failSafeTimer)
          if (active) setLoading(false)
        }
      }
    init()

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event: AuthChangeEvent, session: Session | null) => {
        if (!active) return
        const nextUser = session?.user ?? null
        setUser(nextUser)
        if (nextUser) {
          void loadData(nextUser.id, today).finally(() => {
            if (active) setLoading(false)
          })
        } else {
          setProfile(null)
          setHabits([])
          setLogs([])
          setTodayMood(null)
          setLoading(false)
        }
      }
    )

    return () => {
      active = false
      window.clearTimeout(failSafeTimer)
      subscription.unsubscribe()
    }
  }, [loadData, supabase, today])

  const handleOAuthSignIn = async (provider: 'google' | 'github') => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    })
    if (error) console.error('OAuth sign in error:', error.message)
  }

  const handleSelectMood = async (mood: MoodValue) => {
    if (!user || !today || savingMood) return
    setSavingMood(true)
    const previousMood = todayMood
    setTodayMood(mood)

    const { error } = await supabase
      .from('daily_moods')
      .upsert(
        { user_id: user.id, log_date: today, mood },
        { onConflict: 'user_id,log_date' }
      )

    setSavingMood(false)
    if (error) {
      setTodayMood(previousMood)
      showToast(`Could not save mood: ${error.message}`, 'warning')
    } else {
      sounds.playPop()
      showToast(`Mood logged: ${mood}`, 'info')
    }
  }

  const handleProgress = async (
    habitId: string,
    delta: number,
    action: 'progress' | 'undo' | 'slip' = 'progress'
  ): Promise<boolean> => {
    if (!today) return false

    const { data, error } = await supabase.rpc('log_habit_progress', {
      p_habit_id: habitId,
      p_log_date: today,
      p_value_delta: delta,
      p_action: action,
    })

    if (error) {
      console.error('Error logging habit progress:', error.message || error.details || error)
      showToast(`Could not save progress: ${error.message || 'Database error'}`, 'warning')
      return false
    }

    if (data) {
      const result = Array.isArray(data) ? data[0] : data
      if (!result) return false

      setLogs((prev) => {
        const filtered = prev.filter((l) => !(l.habit_id === habitId && l.log_date === today))
        return [
          ...filtered,
          {
            habit_id: habitId,
            log_date: today,
            current_value: result.current_value,
            status: result.status,
          },
        ]
      })

      setHabits((prev) =>
        prev.map((h) =>
          h.id === habitId
            ? { ...h, current_streak: result.current_streak, longest_streak: result.longest_streak }
            : h
        )
      )

      const prevLevel = Number(profile?.level ?? 1)
      const nextLevel = Number(result.level ?? prevLevel)
      const xpAwarded = Number(result.xp_awarded ?? 0)

      setProfile((prev: any) =>
        prev
          ? {
              ...prev,
              xp: result.total_xp ?? prev.xp,
              level: nextLevel,
            }
          : prev
      )

      if (nextLevel > prevLevel) {
        showToast(`Rank up! You reached Level ${nextLevel} (+${xpAwarded} XP)`, 'success')
      } else if (xpAwarded > 0) {
        showToast(`+${xpAwarded} XP earned`, 'success')
      }

      if (result.hit_limit) {
        showToast('Daily goal already reached.', 'info')
        return false
      }

      if (user) {
        const { data: updatedProfile } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', user.id)
          .single()
        if (updatedProfile) setProfile(updatedProfile)
      }
      return true
    }

    return false
  }

  const handleSaveEdit = async (
    habitId: string,
    updates: {
      title: string
      category: string
      target_value: number
      unit: string | null
      frequency_days: number[]
    }
  ): Promise<boolean> => {
    const { error } = await supabase
      .from('habits')
      .update(updates)
      .eq('id', habitId)

    if (error) {
      showToast(`Could not update habit: ${error.message}`, 'warning')
      return false
    }

    setHabits((prev) => prev.map((h) => (h.id === habitId ? { ...h, ...updates } : h)))
    showToast('Habit updated.', 'success')
    return true
  }

  const handleRepairStreak = async (habitId: string): Promise<boolean> => {
    const { data, error } = await supabase.rpc('repair_streak_with_freeze', {
      p_habit_id: habitId,
      p_restore_streak: 1,
    })

    if (error) {
      showToast(`Could not repair streak: ${error.message}`, 'warning')
      return false
    }

    const row = Array.isArray(data) ? data[0] : data
    if (row) {
      setHabits((prev) =>
        prev.map((h) =>
          h.id === habitId
            ? { ...h, current_streak: row.current_streak, longest_streak: row.longest_streak }
            : h
        )
      )
      setProfile((prev: any) =>
        prev ? { ...prev, streak_freezes_available: row.streak_freezes_available } : prev
      )
      showToast('Streak repaired using 1 Freeze.', 'success')
    }
    return true
  }

  const handleOpenAddModal = () => {
    if (!profile?.is_pro && habits.length >= FREE_HABIT_LIMIT) {
      setIsUpgradeOpen(true)
      return
    }
    setIsModalOpen(true)
  }

  const handleCreateHabit = async (habitPayload: any): Promise<{ success: boolean; error?: string }> => {
    if (!user || !today) return { success: false, error: 'User session not ready.' }

    const { error } = await supabase.from('habits').insert({
      ...habitPayload,
      user_id: user.id,
    })

    if (!error) {
      await loadData(user.id, today)
      setSelectedCategory(habitPayload.category || 'All')
      showToast(`Created "${habitPayload.title}".`, 'success')
      return { success: true }
    } else {
      return { success: false, error: error.message }
    }
  }

  const handleArchiveHabit = async (habitId: string) => {
    const { error } = await supabase
      .from('habits')
      .update({ is_archived: true })
      .eq('id', habitId)

    if (!error) {
      setHabits((prev) => prev.filter((h) => h.id !== habitId))
      if (selectedHabitId === habitId) setSelectedHabitId(null)
      showToast('Habit archived.', 'info')
    } else {
      showToast(`Could not archive habit: ${error.message}`, 'warning')
    }
  }

  const handleFreezeAwarded = () => {
    setMilestoneMessage('Streak Milestone Reached! +1 Streak Freeze earned and added to vault.')
    setTimeout(() => setMilestoneMessage(null), 5000)
    if (user && today) loadData(user.id, today)
  }

  const activeDow = todayDow ?? 0
  const scheduledHabits = habits.filter((h) => isHabitScheduledForDay(h, activeDow))
  const poolHabits = showAllDays ? habits : scheduledHabits

  const todayLogs = logs.filter((l) => l.log_date === today)
  const yesterdayStr = today ? getLocalOffsetDate(-1, today) : ''
  const yesterdayCompletedCount = yesterdayStr
    ? logs.filter((l) => l.log_date === yesterdayStr && l.status === 'completed').length
    : 0

  const headerDateLabel = today
    ? (() => {
        const [y, m, d] = today.split('-').map(Number)
        return new Date(y, (m || 1) - 1, d || 1).toLocaleDateString('en-US', {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
        })
      })()
    : 'Today'

  const filteredHabits = selectedCategory === 'All'
    ? poolHabits
    : poolHabits.filter((h) => h.category === selectedCategory)

  const completedTodayCount = scheduledHabits.filter((h) => {
    const log = todayLogs.find((l) => l.habit_id === h.id)
    return log?.status === 'completed'
  }).length

  const selectedHabit = habits.find((h) => h.id === selectedHabitId) || null

  useEffect(() => {
    if (!today || loading || scheduledHabits.length === 0) return

    const storageKey = `celebrated_${today}`
    let alreadyCelebrated = false
    try {
      alreadyCelebrated = localStorage.getItem(storageKey) === '1'
    } catch {
      alreadyCelebrated = hasCelebrated100Ref.current
    }

    if (completedTodayCount === scheduledHabits.length) {
      if (!alreadyCelebrated && !hasCelebrated100Ref.current) {
        hasCelebrated100Ref.current = true
        try {
          localStorage.setItem(storageKey, '1')
        } catch {}
        confetti({ particleCount: 100, spread: 80, origin: { y: 0.5 } })
        sounds.playSuccess()
        showToast('All habits completed today! 🔥', 'success')
      }
    } else {
      hasCelebrated100Ref.current = false
      try {
        localStorage.removeItem(storageKey)
      } catch {}
    }
  }, [completedTodayCount, scheduledHabits.length, loading, today, showToast])

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400">
        <p className="animate-pulse">Loading Emberly...</p>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center p-6 text-white text-center">
        <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center mb-6">
          <Shield className="w-8 h-8 text-emerald-400" />
        </div>
        <h1 className="text-3xl font-bold tracking-tight mb-2">Emberly</h1>
        <p className="text-slate-400 text-sm max-w-xs mb-8">
          Daily habits, quantifiable goals, and streak freezes that keep your momentum alive.
        </p>

        <div className="w-full max-w-xs space-y-3">
          <button
            onClick={() => handleOAuthSignIn('google')}
            className="w-full flex items-center justify-center gap-2 bg-white text-slate-900 font-medium py-3 rounded-xl hover:bg-slate-100 transition-all text-sm"
          >
            Continue with Google
          </button>
          <button
            onClick={() => handleOAuthSignIn('github')}
            className="w-full flex items-center justify-center gap-2 bg-slate-900 border border-slate-800 text-white font-medium py-3 rounded-xl hover:bg-slate-800 transition-all text-sm"
          >
            Continue with GitHub
          </button>
        </div>
      </div>
    )
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 pb-28">
      <header className="sticky top-0 z-30 bg-slate-950/80 backdrop-blur-md border-b border-slate-800/80 px-4 py-3">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div>
            <div className="flex items-center gap-1.5">
              <h1 className="text-lg font-bold text-slate-100">Emberly</h1>
              {profile?.is_pro ? (
                <span className="bg-gradient-to-r from-emerald-500 to-teal-400 text-slate-950 text-[10px] font-black px-1.5 py-0.5 rounded uppercase tracking-wider">
                  Pro
                </span>
              ) : (
                <button
                  onClick={() => setIsUpgradeOpen(true)}
                  className="flex items-center gap-0.5 bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[10px] font-bold px-1.5 py-0.5 rounded hover:bg-amber-500/20 transition-all"
                >
                  <Zap className="w-2.5 h-2.5 fill-amber-300" />
                  Upgrade
                </button>
              )}
            </div>
            <p className="text-xs text-slate-400">{headerDateLabel}</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 bg-cyan-950/40 border border-cyan-800/50 px-3 py-1 rounded-full text-xs font-medium text-cyan-300">
              <Shield className="w-3.5 h-3.5 text-cyan-400" />
              <span>{profile?.streak_freezes_available ?? 0} Freezes</span>
            </div>
            <PushNotificationToggle onNotify={showToast} />
            <button
              onClick={() => supabase.auth.signOut().then(() => setUser(null))}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-300"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {toast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-md pointer-events-none">
          <div
            className={`px-3.5 py-2.5 rounded-xl border backdrop-blur-md shadow-xl flex items-center gap-2 text-xs font-medium animate-fadeIn ${
              toast.tone === 'success'
                ? 'bg-emerald-950/90 border-emerald-500/40 text-emerald-200'
                : toast.tone === 'warning'
                ? 'bg-amber-950/90 border-amber-500/40 text-amber-200'
                : 'bg-slate-900/95 border-slate-700 text-slate-200'
            }`}
          >
            {toast.tone === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : toast.tone === 'warning' ? (
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            ) : (
              <Info className="w-4 h-4 text-cyan-400 shrink-0" />
            )}
            <span>{toast.text}</span>
          </div>
        </div>
      )}

      {milestoneMessage && (
        <div className="max-w-md mx-auto px-4 mt-3">
          <div className="bg-emerald-500/15 border border-emerald-500/40 rounded-xl p-3 flex items-center gap-2.5 text-xs text-emerald-300 animate-fadeIn">
            <Award className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{milestoneMessage}</span>
          </div>
        </div>
      )}

      <div className="max-w-md mx-auto px-4 mt-5 space-y-4">
        <DailySparkCard
          today={today}
          xp={Number(profile?.xp ?? 0)}
          level={Number(profile?.level ?? 1)}
          mood={todayMood}
          yesterdayCompleted={yesterdayCompletedCount}
          yesterdayTotal={scheduledHabits.length}
          onSelectMood={handleSelectMood}
          savingMood={savingMood}
        />

        <Heatmap logs={logs} totalHabitsCount={scheduledHabits.length} />

        <DailyProgressBar
          total={scheduledHabits.length}
          completed={completedTodayCount}
        />

        <div>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-300">Today&apos;s Habits</h2>
              {!profile?.is_pro && (
                <span className="text-[11px] text-slate-500 font-medium">
                  ({habits.length}/{FREE_HABIT_LIMIT})
                </span>
              )}
              {habits.length !== scheduledHabits.length && (
                <button
                  type="button"
                  onClick={() => setShowAllDays((prev) => !prev)}
                  className="text-[11px] text-cyan-400 hover:text-cyan-300 underline underline-offset-2"
                >
                  {showAllDays ? 'Scheduled only' : `All (${habits.length})`}
                </button>
              )}
            </div>
            <button
              onClick={handleOpenAddModal}
              className="flex items-center gap-1 text-xs font-semibold text-emerald-400 hover:text-emerald-300"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Habit</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-3 scrollbar-none">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`text-xs px-2.5 py-1 rounded-lg border transition-all whitespace-nowrap ${
                  selectedCategory === cat
                    ? 'bg-slate-100 text-slate-900 border-white font-medium'
                    : 'bg-slate-900 text-slate-400 border-slate-800 hover:border-slate-700'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            {filteredHabits.length === 0 ? (
              <div className="p-8 text-center border border-dashed border-slate-800 rounded-2xl">
                <p className="text-xs text-slate-400">
                  {showAllDays
                    ? 'No habits found in this category.'
                    : 'No habits scheduled for today. Tap "All" to view rest-day habits.'}
                </p>
              </div>
            ) : (
              filteredHabits.map((habit) => (
                <HabitCard
                  key={habit.id}
                  habit={habit}
                  log={todayLogs.find((l) => l.habit_id === habit.id)}
                  isRestDay={!isHabitScheduledForDay(habit, activeDow)}
                  onSelect={(h) => setSelectedHabitId(h.id)}
                  onProgress={handleProgress}
                  onArchive={handleArchiveHabit}
                  onFreezeAwarded={handleFreezeAwarded}
                  onNotify={showToast}
                />
              ))
            )}
          </div>
        </div>
      </div>

      <HabitDetailDrawer
        habit={selectedHabit}
        logs={logs}
        freezesAvailable={Number(profile?.streak_freezes_available ?? 0)}
        onClose={() => setSelectedHabitId(null)}
        onSaveEdit={handleSaveEdit}
        onArchive={handleArchiveHabit}
        onRepairStreak={handleRepairStreak}
      />

      <NewHabitModal
        isOpen={isModalOpen}
        initialCategory={selectedCategory !== 'All' ? selectedCategory : 'General'}
        onClose={() => setIsModalOpen(false)}
        onSave={handleCreateHabit}
      />

      <UpgradeModal
        isOpen={isUpgradeOpen}
        onClose={() => setIsUpgradeOpen(false)}
      />
    </main>
  )
}