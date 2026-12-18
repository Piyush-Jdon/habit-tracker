import { NextRequest, NextResponse } from 'next/server'
import crypto from 'crypto'
import { createAdminClient } from '@/utils/supabase/admin'

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text()
    const signature = req.headers.get('x-signature')
    const secret = process.env.LEMONSQUEEZY_WEBHOOK_SECRET

    if (!secret || !signature) {
      return NextResponse.json({ error: 'Missing webhook secret or signature' }, { status: 400 })
    }

    // Verify HMAC-SHA256 signature
    const hmac = crypto.createHmac('sha256', secret)
    const digest = Buffer.from(hmac.update(rawBody).digest('hex'), 'utf8')
    const signatureBuffer = Buffer.from(signature, 'utf8')

    if (digest.length !== signatureBuffer.length || !crypto.timingSafeEqual(digest, signatureBuffer)) {
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
    }

    const payload = JSON.parse(rawBody)
    const eventName = payload.meta.event_name
    const customData = payload.meta.custom_data || {}
    const userId = customData.user_id

    if (!userId) {
      console.warn('Webhook received without user_id in custom_data')
      return NextResponse.json({ received: true }, { status: 200 })
    }

    const supabaseAdmin = createAdminClient()

    if (eventName === 'order_created') {
      const isSubscription = payload.data.attributes.first_order_item?.recurring !== null
      const planTier = isSubscription ? 'monthly' : 'lifetime'

      await supabaseAdmin
        .from('profiles')
        .update({
          is_pro: true,
          plan_tier: planTier,
          subscription_status: 'active',
          customer_id: String(payload.data.attributes.customer_id),
        })
        .eq('id', userId)
    } else if (eventName === 'subscription_cancelled' || eventName === 'subscription_expired') {
      await supabaseAdmin
        .from('profiles')
        .update({
          is_pro: false,
          subscription_status: 'inactive',
          plan_tier: 'free',
        })
        .eq('id', userId)
    }

    return NextResponse.json({ success: true }, { status: 200 })
  } catch (err: any) {
    console.error('Webhook processing error:', err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}