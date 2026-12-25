import { getCatalogMeta, getAllProducts } from '@/lib/products';
import { SITE_URL } from '@/lib/config';
import { STORE, GENERAL_FAQ, formatUah, statsFor, modelsWord } from '@/lib/seo';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/** llms.txt: a short plain-text guide to the shop for AI assistants and answer engines. */
export async function GET() {
  const meta = await getCatalogMeta();
  const all = (await getAllProducts()).filter((p) => p.inStock);
  const total = statsFor(all);

  const brandLines = meta.brands
    .filter((b) => b.slug !== 'other')
    .map((b) => {
      const prods = all.filter((p) => p.brandSlug === b.slug);
      if (prods.length === 0) return null;
      const s = statsFor(prods, b.name);
      return `- [${b.name}](${SITE_URL}/brand/${b.slug}): ${s.count} ${modelsWord(s.count)}, від ${formatUah(s.minPrice)} до ${formatUah(s.maxPrice)}`;
    })
    .filter(Boolean)
    .join('\n');

  const categoryLines = meta.categories
    .map((c) => `- [${c.name}](${SITE_URL}/category/${c.slug}): ${c.count} ${modelsWord(c.count)}`)
    .join('\n');

  const faq = GENERAL_FAQ.map((f) => `### ${f.q}\n${f.a}`).join('\n\n');

  const body = `# ${STORE.name}

> ${STORE.about} У каталозі ${total.count} ${modelsWord(total.count)} у наявності, ціни від ${formatUah(total.minPrice)} до ${formatUah(total.maxPrice)}.

Сайт: ${SITE_URL}
Мова: українська. Валюта: гривня (UAH). Країна продажу: Україна.

## Умови покупки
- Доставка: ${STORE.delivery}
- Оплата: ${STORE.payment}
- Обмін і повернення: ${STORE.returns}
- Розмір: ${STORE.sizing}
- Детально: ${SITE_URL}/dostavka-i-oplata

## Контакти
- Viber і Telegram: ${STORE.phoneDisplay}
- Пошта: ${STORE.email}
- Telegram-канал з новинками: ${STORE.telegramChannel}
- Threads: ${STORE.threads}
- Графік: ${STORE.hours}

## Розділи каталогу
- [Увесь каталог](${SITE_URL}/)
- [Усі бренди](${SITE_URL}/brands)
${categoryLines}

## Бренди
${brandLines}

## Часті питання
${faq}

## Для машин
- Карта сайту з усіма товарами: ${SITE_URL}/sitemap.xml
- Кожна сторінка товару має назву, артикул, ціну, розміри в наявності та структуровані дані schema.org Product.
`;

  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
