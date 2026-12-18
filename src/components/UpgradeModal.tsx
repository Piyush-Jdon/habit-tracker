'use client'

import React, { useState } from 'react'
import { X, Check, Sparkles, Zap, ShieldCheck, CreditCard, QrCode, Copy } from 'lucide-react'

interface UpgradeModalProps {
  isOpen: boolean
  userId?: string
  userEmail?: string
  onClose: () => void
}

export default function UpgradeModal({ isOpen, userId, userEmail, onClose }: UpgradeModalProps) {
  const [paymentMethod, setPaymentMethod] = useState<'card' | 'upi'>('card')
  const [copied, setCopied] = useState(false)

  if (!isOpen) return null

  const monthlyUrl = process.env.NEXT_PUBLIC_LS_MONTHLY_URL || '#'
  const lifetimeUrl = process.env.NEXT_PUBLIC_LS_LIFETIME_URL || '#'
  const upiId = process.env.NEXT_PUBLIC_UPI_ID || 'yourname@upi'
  const upiName = encodeURIComponent(process.env.NEXT_PUBLIC_UPI_NAME || 'Emberly Pro')

  const handleCardCheckout = (baseUrl: string) => {
    if (!baseUrl || baseUrl === '#') {
      alert('Checkout link is being configured. Please use UPI or contact support.')
      return
    }
    // Append user_id and email so the webhook automatically upgrades the exact account
    const separator = baseUrl.includes('?') ? '&' : '?'
    const checkoutUrl = `${baseUrl}${separator}checkout[custom][user_id]=${userId || ''}&checkout[email]=${encodeURIComponent(userEmail || '')}`
    window.open(checkoutUrl, '_blank')
  }

  const handleCopyUPI = () => {
    navigator.clipboard.writeText(upiId)
    setCopied(true)
    setTimeout(() => setCopied(false), 2500)
  }

  // Pre-configured UPI Deep Links for mobile tap-to-pay
  const upiMonthlyLink = `upi://pay?pa=${upiId}&pn=${upiName}&am=299&cu=INR&tn=Pro_Monthly_${userId || ''}`
  const upiLifetimeLink = `upi://pay?pa=${upiId}&pn=${upiName}&am=2499&cu=INR&tn=Lifetime_Deal_${userId || ''}`

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-fadeIn">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl relative overflow-hidden">
        <div className="absolute -top-16 -right-16 w-36 h-36 bg-emerald-500/10 rounded-full blur-2xl pointer-events-none" />

        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
              <Zap className="w-4 h-4 fill-emerald-400" />
            </div>
            <h3 className="text-base font-bold text-slate-100">Upgrade to Pro</h3>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-200">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Value Proposition List */}
        <div className="py-4 space-y-2 text-xs text-slate-300">
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
            <span><strong>Unlimited habits</strong> (Free tier capped at 5)</span>
          </div>
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
            <span><strong>Abstinence tracking</strong> to conquer negative habits</span>
          </div>
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
            <span><strong>Earnable streak freezes</strong> on 14-day milestones</span>
          </div>
        </div>

        {/* Payment Rail Toggle */}
        <div className="flex p-1 bg-slate-950 border border-slate-800 rounded-xl mb-4 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setPaymentMethod('card')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg transition-all ${
              paymentMethod === 'card'
                ? 'bg-slate-800 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <CreditCard className="w-3.5 h-3.5" />
            <span>Card (Global USD)</span>
          </button>
          <button
            type="button"
            onClick={() => setPaymentMethod('upi')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg transition-all ${
              paymentMethod === 'upi'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>UPI / QR (India ₹)</span>
          </button>
        </div>

        {/* Pricing Cards */}
        {paymentMethod === 'card' ? (
          <div className="grid grid-cols-2 gap-3">
            <div className="border border-slate-800 bg-slate-950/60 rounded-2xl p-3.5 flex flex-col justify-between">
              <div>
                <p className="text-[11px] font-medium text-slate-400">Pro Monthly</p>
                <div className="flex items-baseline gap-1 mt-1">
                  <span className="text-xl font-bold text-slate-100">$3.99</span>
                  <span className="text-[10px] text-slate-500">/ mo</span>
                </div>
                <p className="text-[10px] text-slate-400 mt-1">Cancel anytime</p>
              </div>
              <button
                onClick={() => handleCardCheckout(monthlyUrl)}
                className="mt-3 w-full py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl transition-all"
              >
                Subscribe
              </button>
            </div>

            <div className="border-2 border-emerald-500/40 bg-emerald-950/10 rounded-2xl p-3.5 flex flex-col justify-between relative">
              <span className="absolute -top-2.5 right-2 bg-emerald-500 text-slate-950 text-[9px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                Founder Deal
              </span>
              <div>
                <p className="text-[11px] font-medium text-emerald-400 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> Lifetime
                </p>
                <div className="flex items-baseline gap-1 mt-1">
                  <span className="text-xl font-bold text-slate-100">$49</span>
                  <span className="text-[10px] text-slate-500">one-time</span>
                </div>
                <p className="text-[10px] text-slate-400 mt-1">Zero recurring fees</p>
              </div>
              <button
                onClick={() => handleCardCheckout(lifetimeUrl)}
                className="mt-3 w-full py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold rounded-xl shadow-md shadow-emerald-500/20 transition-all"
              >
                Get Lifetime
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="border border-slate-800 bg-slate-950/80 rounded-2xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">UPI ID for Direct Transfer:</span>
                <button
                  onClick={handleCopyUPI}
                  className="flex items-center gap-1 text-emerald-400 hover:text-emerald-300 font-medium"
                >
                  <Copy className="w-3 h-3" />
                  <span>{copied ? 'Copied!' : 'Copy'}</span>
                </button>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-2 text-center font-mono text-xs text-slate-200">
                {upiId}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-center">
              <a
                href={upiMonthlyLink}
                className="p-3 rounded-xl border border-slate-800 bg-slate-950 hover:border-slate-700 block transition-all"
              >
                <p className="text-[11px] text-slate-400">Monthly Plan</p>
                <p className="text-base font-bold text-slate-100 mt-0.5">₹299</p>
                <span className="inline-block mt-2 text-[10px] font-semibold text-slate-300 bg-slate-800 px-2 py-1 rounded-lg">
                  Pay via App
                </span>
              </a>

              <a
                href={upiLifetimeLink}
                className="p-3 rounded-xl border border-emerald-500/30 bg-emerald-950/20 hover:border-emerald-500/50 block transition-all relative"
              >
                <span className="absolute -top-2 right-2 bg-emerald-500 text-slate-950 text-[8px] font-bold px-1.5 py-0.2 rounded-full">
                  SAVE 80%
                </span>
                <p className="text-[11px] text-emerald-400">Founder Lifetime</p>
                <p className="text-base font-bold text-slate-100 mt-0.5">₹2,499</p>
                <span className="inline-block mt-2 text-[10px] font-semibold text-slate-950 bg-emerald-400 px-2 py-1 rounded-lg">
                  Pay via App
                </span>
              </a>
            </div>
            <p className="text-[10px] text-center text-slate-500">
              After paying, accounts activate automatically via memo or within 2 hours.
            </p>
          </div>
        )}

        <p className="text-[11px] text-center text-slate-500 mt-4 flex items-center justify-center gap-1">
          <ShieldCheck className="w-3.5 h-3.5 text-slate-400" /> 14-day refund policy. Clean, simple, transparent.
        </p>
      </div>
    </div>
  )
}