import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import fs from 'fs';
import path from 'path';
import { SITE_URL } from '@/lib/config';
import { validateUkrainianPhone } from '@/lib/phone';
import { describeTrafficSource, detectApp, sanitizeTrafficSource } from '@/lib/traffic-source';

const orderSchema = z.object({
  customerName: z.string().min(2, 'Вкажіть ваше імʼя та прізвище'),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  phone: z
    .string()
    .min(1, 'Вкажіть номер телефону')
    .superRefine((val, ctx) => {
      const check = validateUkrainianPhone(val);
      if (!check.isValid) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: check.error || 'Вкажіть коректний мобільний номер телефону',
        });
      }
    }),
  city: z.string().min(2, 'Вкажіть місто доставки'),
  warehouse: z
    .string()
    .min(1, 'Вкажіть номер відділення Нової Пошти')
    .refine(
      (val) => !val.toLowerCase().includes('поштомат') && !val.toLowerCase().includes('почтомат'),
      'Доставка взуття здійснюється виключно у відділення Нової Пошти (для огляду та примірки)'
    ),
  comment: z.string().optional(),
  dontCall: z.boolean().optional(),
  items: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      sku: z.string(),
      size: z.string(),
      price: z.number().positive(),
      quantity: z.number().int().positive(),
      slug: z.string().optional(),
    })
  ).min(1, 'Кошик порожній'),
  totalAmount: z.number().positive(),
  // Where the buyer came from (see src/lib/traffic-source.ts); never blocks an order.
  trafficSource: z.unknown().optional(),
});

const ORDERS_FILE = process.env.ORDERS_FILE_PATH || path.join(process.cwd(), 'src', 'data', 'orders.json');

function saveOrderToDb(order: any) {
  try {
    fs.mkdirSync(path.dirname(ORDERS_FILE), { recursive: true });
    let orders = [];
    if (fs.existsSync(ORDERS_FILE)) {
      const data = fs.readFileSync(ORDERS_FILE, 'utf-8');
      orders = JSON.parse(data || '[]');
    }
    orders.unshift(order);
    fs.writeFileSync(ORDERS_FILE, JSON.stringify(orders, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed to save order to disk:', err);
  }
}

async function sendTelegramNotification(order: any) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID || '7907920864';

  if (!token || !chatId) {
    console.log('ℹ️ Telegram не налаштовано (TELEGRAM_BOT_TOKEN або TELEGRAM_CHAT_ID відсутні у .env).');
    return;
  }

  const phoneValidation = validateUkrainianPhone(order.phone);
  const cleanDigits = phoneValidation.normalized || order.phone.replace(/\D/g, '');
  const normalizedPhone = cleanDigits.startsWith('38') ? cleanDigits : '38' + cleanDigits;
  const phoneCallLink = `tel:+${normalizedPhone}`;
  const tgLink = `https://t.me/+${normalizedPhone}`;
  const viberLink = `viber://chat?number=%2B${normalizedPhone}`;
  const displayPhone = phoneValidation.formatted || order.phone;
  const operatorText = phoneValidation.operator ? ` (${phoneValidation.operator})` : '';

  const esc = (s: unknown) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const itemsList = order.items
    .map((i: any) => {
      const productUrl = i.slug ? `${SITE_URL}/product/${encodeURIComponent(i.slug)}` : null;
      const title = productUrl ? `<a href="${productUrl}">${esc(i.name)}</a>` : `<b>${esc(i.name)}</b>`;
      const art = encodeURIComponent(i.sku.trim());
      const supplierUrl = `https://easydrop.one/catalog-view/923/10734/?search=${art}&item-text=${art}&tags=`;
      return `• ${title}\n  Розмір: <b>${esc(i.size)}</b> | Арт: <code>${esc(i.sku)}</code> | К-сть: ${i.quantity} шт. | <b>${i.price.toLocaleString('uk-UA')} ₴</b>\n  🏷 Постачальник: <a href="${esc(supplierUrl)}">відкрити в EasyDrop</a>`;
    })
    .join('\n\n');

  const text =
    `🔥 <b>НОВЕ ЗАМОВЛЕННЯ #${order.id}</b>\n\n` +
    `👤 <b>Клієнт:</b> ${esc(order.customerName)}\n` +
    `📞 <b>Телефон:</b> <a href="${phoneCallLink}">${esc(displayPhone)}</a>${esc(operatorText)}\n` +
    `💬 <b>Швидкий зв'язок:</b> <a href="${tgLink}">Telegram</a> • <a href="${viberLink}">Viber</a>\n` +
    (order.dontCall
      ? `🔕 <b>Дзвінок:</b> <b>НЕ ТЕЛЕФОНУВАТИ</b> (відправляти без підтвердження)\n`
      : `🔔 <b>Дзвінок:</b> Потрібен дзвінок для підтвердження\n`) +
    `📍 <b>Місто:</b> ${esc(order.city)}\n` +
    `📦 <b>Нова Пошта:</b> ${esc(order.warehouse)}\n` +
    (order.comment ? `💬 <b>Коментар:</b> <i>${esc(order.comment)}</i>\n` : '') +
    `📈 <b>Джерело:</b> ${esc(order.trafficSourceText || 'Прямий захід або не визначено')}\n` +
    `\n🛒 <b>Товари (${order.items.length}):</b>\n${itemsList}\n\n` +
    `💰 <b>РАЗОМ ДО СПЛАТИ:</b> <b>${order.totalAmount.toLocaleString('uk-UA')} ₴</b>\n` +
    `💳 <b>Спосіб оплати:</b> Накладений платіж (при отриманні)\n` +
    `🕒 <b>Час:</b> ${new Date().toLocaleString('uk-UA', { timeZone: 'Europe/Kyiv' })}`;

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      }),
    });

    if (!res.ok) {
      const errBody = await res.text();
      console.error(`❌ Telegram API Error (${res.status}):`, errBody);
    } else {
      console.log(`✅ Telegram сповіщення успішно надіслано для замовлення #${order.id}`);
    }
  } catch (err) {
    console.error('Telegram notification network error:', err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const validatedData = orderSchema.parse(body);

    const orderId = `VX-${Date.now().toString().slice(-6)}`;
    const { trafficSource: rawTrafficSource, ...orderData } = validatedData;
    // Fallback when the browser remembered nothing: an in-app browser at checkout still tells us the app.
    const checkoutApp = detectApp(req.headers.get('user-agent'));
    const trafficSource =
      sanitizeTrafficSource(rawTrafficSource) ?? (checkoutApp ? { last: { app: checkoutApp } } : undefined);
    const sourceInfo = describeTrafficSource(trafficSource);
    const orderRecord = {
      id: orderId,
      ...orderData,
      trafficSource,
      trafficSourceLabel: sourceInfo.label,
      trafficSourceText: sourceInfo.text,
      status: 'new',
      createdAt: new Date().toISOString(),
    };

    // 1. Save order to persistent local database
    saveOrderToDb(orderRecord);

    // 2. Dispatch Telegram alert & Google Sheets sync
    await sendTelegramNotification(orderRecord);
    try {
      const { sendOrderToGoogleSheets } = await import('@/lib/google-sheets');
      await sendOrderToGoogleSheets(orderRecord);
    } catch (gsErr) {
      console.error('Google Sheets sync error:', gsErr);
    }

    // 3. Dispatch Meta CAPI Purchase event (server-side deduplication)
    try {
      const { sendMetaServerEvent } = await import('@/lib/meta-conversions');
      await sendMetaServerEvent({
        eventName: 'Purchase',
        eventId: orderId,
        sourceUrl: req.headers.get('referer') || `${SITE_URL}/checkout`,
        user: {
          name: validatedData.customerName,
          phone: validatedData.phone,
          clientIp:
            req.headers.get('cf-connecting-ip') ||
            req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
            req.headers.get('x-real-ip') ||
            undefined,
          clientUserAgent: req.headers.get('user-agent') || undefined,
        },
        customData: {
          value: validatedData.totalAmount,
          currency: 'UAH',
          content_type: 'product',
          content_ids: validatedData.items.map((i) => i.id),
          num_items: validatedData.items.reduce((s, i) => s + i.quantity, 0),
        },
      });
    } catch (capiErr) {
      console.error('CAPI trigger error:', capiErr);
    }

    return NextResponse.json({
      success: true,
      orderId,
      totalAmount: validatedData.totalAmount,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, errors: error.flatten().fieldErrors },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { success: false, message: 'Помилка створення замовлення' },
      { status: 500 }
    );
  }
}
