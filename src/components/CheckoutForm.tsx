'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { useCartStore } from '@/lib/cart-store';
import { Truck, ShieldCheck, ShoppingBag, Loader2, ArrowLeft } from 'lucide-react';
import { NovaPoshtaDeliverySelect } from '@/components/NovaPoshtaDeliverySelect';
import { readTrafficSource } from '@/components/TrafficSourceTracker';
import {
  extractPhoneDigits,
  extractNationalDigits,
  formatUkrainianPhone,
  validateUkrainianPhone,
  UKRAINIAN_OPERATORS,
} from '@/lib/phone';

export function CheckoutForm() {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const { items, getTotalAmount, clearCart } = useCartStore();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [phoneTouched, setPhoneTouched] = useState(false);
  const phoneInputRef = useRef<HTMLInputElement>(null);
  const [city, setCity] = useState('');
  const [warehouse, setWarehouse] = useState('');
  const [comment, setComment] = useState('');
  const [dontCall, setDontCall] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const phoneValidation = useMemo(() => {
    return validateUkrainianPhone(phone);
  }, [phone]);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Format Ukrainian phone mask +380 (XX) XXX-XX-XX
  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawVal = e.target.value;
    const digits = extractPhoneDigits(rawVal);
    if (!digits) {
      setPhone('');
      return;
    }
    const formatted = formatUkrainianPhone(digits);
    setPhone(formatted);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!lastName.trim() || lastName.trim().length < 2) {
      setErrorMsg('Будь ласка, вкажіть ваше прізвище');
      return;
    }

    if (!firstName.trim() || firstName.trim().length < 2) {
      setErrorMsg('Будь ласка, вкажіть ваше імʼя');
      return;
    }

    const phoneCheck = validateUkrainianPhone(phone);
    if (!phoneCheck.isValid) {
      setPhoneTouched(true);
      setErrorMsg(phoneCheck.error || 'Вкажіть коректний мобільний номер телефону');
      phoneInputRef.current?.focus();
      return;
    }

    if (!city.trim() || city.trim().length < 2) {
      setErrorMsg('Вкажіть місто для доставки');
      return;
    }

    if (!warehouse.trim()) {
      setErrorMsg('Вкажіть номер відділення Нової Пошти');
      return;
    }

    if (warehouse.toLowerCase().includes('поштомат') || warehouse.toLowerCase().includes('почтомат')) {
      setErrorMsg('Доставка здійснюється виключно у відділення Нової Пошти (для огляду та примірки)');
      return;
    }

    if (items.length === 0) {
      setErrorMsg('Кошик порожній. Додайте товар перед оформленням.');
      return;
    }

    setIsSubmitting(true);

    try {
      const fullName = `${lastName.trim()} ${firstName.trim()}`;
      const payload = {
        customerName: fullName,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phone: phoneCheck.formatted || phone.trim(),
        city: city.trim(),
        warehouse: warehouse.trim(),
        comment: comment.trim() || undefined,
        dontCall,
        items: items.map((i) => ({
          id: i.product.id,
          name: i.product.name,
          sku: i.product.sku,
          size: i.size,
          price: i.product.price,
          quantity: i.quantity,
          slug: i.product.slug,
        })),
        totalAmount: getTotalAmount(),
        trafficSource: readTrafficSource(),
      };

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        if (data.errors?.phone) {
          const pErr = Array.isArray(data.errors.phone) ? data.errors.phone[0] : data.errors.phone;
          setPhoneTouched(true);
          phoneInputRef.current?.focus();
          throw new Error(pErr);
        }
        throw new Error(data.message || 'Не вдалося створити замовлення');
      }

      // Store in sessionStorage for one-time deduplicated Purchase event
      if (typeof window !== 'undefined') {
        sessionStorage.setItem(
          `vexaro_order_${data.orderId}`,
          JSON.stringify({
            orderId: data.orderId,
            totalAmount: data.totalAmount,
            items: payload.items,
            city: payload.city,
            warehouse: payload.warehouse,
            customerName: payload.customerName,
            phone: payload.phone,
            dontCall: payload.dontCall,
          })
        );
      }

      // Clear cart
      clearCart();

      // Redirect to Thank-You page
      router.push(`/thank-you?orderId=${data.orderId}`);
    } catch (err: any) {
      setErrorMsg(err.message || 'Помилка надсилання замовлення. Спробуйте ще раз.');
      setIsSubmitting(false);
    }
  };

  if (!mounted) return null;

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-surface p-12 text-center my-6">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-surface-raised border border-border text-muted mb-4">
          <ShoppingBag className="h-8 w-8 text-primary" />
        </div>
        <h3 className="text-base font-bold text-foreground mb-1">Ваш кошик порожній</h3>
        <p className="text-xs text-muted max-w-sm mb-6">
          Виберіть моделі в каталозі, щоб оформити доставку.
        </p>
        <Link
          href="/"
          className="inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-5 text-xs font-bold uppercase tracking-wider text-white hover:bg-primary-hover shadow-sm"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Перейти до каталогу</span>
        </Link>
      </div>
    );
  }

  const totalAmount = getTotalAmount();

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      {/* Left: Input Fields */}
      <div className="lg:col-span-7 space-y-6">
        {/* Recipient info block */}
        <div className="rounded-2xl border border-border bg-surface p-5">
          <h2 className="text-sm font-bold uppercase tracking-wider text-foreground mb-4">
            1. Дані одержувача
          </h2>

          <div className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-muted block mb-1.5">
                Прізвище <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Петренко"
                autoComplete="family-name"
                className="w-full h-11 rounded-lg border border-border bg-background px-3.5 text-sm text-foreground placeholder:text-muted focus:border-primary focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-muted block mb-1.5">
                Імʼя <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="Іван"
                autoComplete="given-name"
                className="w-full h-11 rounded-lg border border-border bg-background px-3.5 text-sm text-foreground placeholder:text-muted focus:border-primary focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-muted block">
                  Номер телефону <span className="text-rose-500">*</span>
                </label>
                {phoneValidation.isValid && phoneValidation.operator && (
                  <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                    {phoneValidation.operator}
                  </span>
                )}
              </div>
              <div className="relative">
                <input
                  ref={phoneInputRef}
                  type="tel"
                  required
                  inputMode="tel"
                  value={phone}
                  onChange={handlePhoneChange}
                  onBlur={() => {
                    setPhoneTouched(true);
                    if (!extractPhoneDigits(phone)) {
                      setPhone('');
                    }
                  }}
                  placeholder="+380 (97) 123-45-67"
                  className={`w-full h-11 rounded-lg border bg-background px-3.5 text-sm font-mono text-foreground placeholder:text-muted focus:outline-none transition-colors ${
                    phone && phoneValidation.isValid
                      ? 'border-emerald-500 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500'
                      : phoneTouched && phone && !phoneValidation.isValid
                      ? 'border-rose-500 focus:border-rose-500 focus:ring-1 focus:ring-rose-500'
                      : 'border-border focus:border-primary'
                  }`}
                />
              </div>

              {/* Status / helper message below the input */}
              {phone && phoneValidation.isValid ? (
                <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-1.5 flex items-center gap-1.5 font-medium">
                  <span className="text-sm leading-none">✓</span> Номер підтверджено ({phoneValidation.operator})
                </p>
              ) : phone && (phoneTouched || extractPhoneDigits(phone).length >= 9 || (extractPhoneDigits(phone).length >= 2 && !UKRAINIAN_OPERATORS['0' + extractPhoneDigits(phone).substring(0, 2)])) && !phoneValidation.isValid ? (
                <p className="text-xs text-rose-500 mt-1.5 flex items-start gap-1.5 font-medium leading-snug">
                  <span className="text-sm leading-none shrink-0">⚠️</span>
                  <span>{phoneValidation.error}</span>
                </p>
              ) : (
                <p className="text-[11px] text-muted mt-1 leading-normal">
                  Для надсилання ТТН та сповіщень Нової Пошти (Київстар, Vodafone, lifecell)
                </p>
              )}
            </div>

            {/* Option: Можна мені не телефонувати */}
            <label className="flex items-start gap-3 rounded-xl border border-border bg-background/50 p-3.5 hover:border-primary/50 hover:bg-surface-raised cursor-pointer transition-all select-none group mt-2">
              <input
                type="checkbox"
                checked={dontCall}
                onChange={(e) => setDontCall(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-border text-primary focus:ring-0 accent-primary cursor-pointer shrink-0"
              />
              <div className="flex flex-col">
                <span className="text-sm font-bold text-foreground leading-snug group-hover:text-primary transition-colors">
                  Можна мені не телефонувати
                </span>
                <span className="text-xs text-muted mt-0.5 leading-normal">
                  Дані вірні — відправляйте без дзвінка-підтвердження
                </span>
              </div>
            </label>
          </div>
        </div>

        {/* Delivery info block */}
        <div className="rounded-2xl border border-border bg-surface p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-foreground">
              2. Доставка (Нова Пошта)
            </h2>
            <span className="text-xs text-primary font-semibold">1–2 дні</span>
          </div>

          <div className="space-y-4">
            <NovaPoshtaDeliverySelect
              city={city}
              warehouse={warehouse}
              onCityChange={setCity}
              onWarehouseChange={setWarehouse}
            />

            <div>
              <label className="text-xs font-semibold text-muted block mb-1.5">
                Коментар до замовлення (необовʼязково)
              </label>
              <textarea
                rows={2}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Уточнення щодо часу дзвінка або доставки..."
                className="w-full rounded-lg border border-border bg-background p-3 text-sm text-foreground placeholder:text-muted focus:border-primary focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Payment notice */}
        <div className="rounded-2xl border border-border bg-surface p-5">
          <div className="flex items-start gap-3">
            <ShieldCheck className="h-5 w-5 text-primary shrink-0 mt-0.5" />
            <div className="text-xs">
              <strong className="block text-foreground font-semibold mb-1">
                Оплата при отриманні (накладений платіж)
              </strong>
              <p className="text-muted leading-relaxed">
                Жодної передоплати. Ви оглядаєте посилку у відділенні Нової Пошти, приміряєте взуття і тільки після цього сплачуєте готівкою або банківською карткою.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Right: Order Summary Sidebar */}
      <div className="lg:col-span-5">
        <div className="sticky top-20 rounded-2xl border border-border bg-surface p-5 space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-foreground border-b border-border pb-3">
            Ваше замовлення ({items.reduce((s, i) => s + i.quantity, 0)})
          </h2>

          {/* Items list */}
          <div className="divide-y divide-border max-h-72 overflow-y-auto pr-1">
            {items.map((item) => (
              <div
                key={`${item.product.id}-${item.size}`}
                className="py-3 flex gap-3 items-center"
              >
                <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-surface-raised border border-border">
                  <Image
                    src={item.product.images[0] || '/placeholder.png'}
                    alt={item.product.name}
                    fill
                    sizes="56px"
                    className="object-cover"
                  />
                </div>

                <div className="flex-1 min-w-0">
                  <h4 className="text-xs font-semibold text-foreground truncate">
                    {item.product.name}
                  </h4>
                  <div className="text-[11px] text-muted mt-0.5">
                    Розмір: <b className="text-foreground">{item.size}</b> • {item.quantity} шт.
                  </div>
                </div>

                <div className="text-xs font-bold text-foreground">
                  {(item.product.price * item.quantity).toLocaleString('uk-UA')} ₴
                </div>
              </div>
            ))}
          </div>

          {/* Financial summary */}
          <div className="border-t border-border pt-4 space-y-2 text-xs">
            <div className="flex justify-between text-muted">
              <span>Вартість товарів:</span>
              <span className="text-foreground font-semibold">
                {totalAmount.toLocaleString('uk-UA')} ₴
              </span>
            </div>

            <div className="flex justify-between text-muted">
              <span>Доставка (Нова Пошта):</span>
              <span className="text-foreground">За тарифами перевізника</span>
            </div>

            <div className="flex justify-between items-baseline pt-2 border-t border-border">
              <span className="text-sm font-bold text-foreground">Разом до сплати:</span>
              <span className="text-xl font-black text-foreground">
                {totalAmount.toLocaleString('uk-UA')} ₴
              </span>
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-lg bg-rose-500/10 border border-rose-500/30 p-3 text-xs text-rose-400">
              {errorMsg}
            </div>
          )}

          {/* Submit button */}
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full h-14 sm:h-16 rounded-xl sm:rounded-2xl bg-primary text-sm sm:text-base font-extrabold uppercase tracking-wider text-white hover:bg-primary-hover active:scale-[0.99] shadow-lg shadow-primary/25 hover:shadow-primary/35 disabled:opacity-50 transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                <span>Оформляємо замовлення...</span>
              </>
            ) : (
              <span>Підтвердити замовлення</span>
            )}
          </button>

          <p className="text-center text-[11px] text-muted leading-tight">
            Натискаючи кнопку, ви підтверджуєте замовлення з післяплатою у відділенні Нової Пошти.
          </p>
        </div>
      </div>
    </form>
  );
}
