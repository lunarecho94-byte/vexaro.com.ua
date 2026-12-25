import { Product } from '@/types/product';
import { SITE_URL, SITE_NAME } from '@/lib/config';

/**
 * Facts about the store, written once and reused by pages, structured data and llms.txt.
 * Only facts the site already states. Change them here and every page follows.
 */
export const STORE = {
  name: SITE_NAME,
  url: SITE_URL,
  logo: `${SITE_URL}/images/vexaro-logo.png`,
  icon: `${SITE_URL}/icons/icon-512.png`,
  phone: '+380974524435',
  phoneDisplay: '+38 (097) 452-44-35',
  email: 'lunarecho94@icloud.com',
  telegramChannel: 'https://t.me/vexaro_ua',
  telegramChat: 'https://t.me/+380974524435',
  threads: 'https://www.threads.com/@vexaro_ua',
  hours: 'Пн–Нд: 09:00 – 20:00 (без вихідних)',
  returnDays: 14,
  about:
    'VEXARO — спеціалізований інтернет-магазин кросівок і взуття в Україні. Прямі поставки зі складів в Україні, доставка Новою Поштою 1–2 дні, оплата при отриманні після огляду та примірки.',
  delivery:
    'Доставка Новою Поштою по всій Україні, термін 1–2 дні. Замовлення відправляємо щодня, зазвичай у день замовлення.',
  payment:
    'Оплата при отриманні (накладений платіж) без передоплати. Ви оглядаєте та приміряєте взуття у відділенні Нової Пошти і тільки потім оплачуєте.',
  returns:
    '14 днів на обмін розміру або повернення коштів згідно із законодавством України.',
  sizing:
    'Розмір підбирається за довжиною устілки. Обведіть стопу на папері й виміряйте відстань від п’яти до найдовшого пальця, а на сторінці товару звірте з таблицею розмірів. Менеджер допоможе з вибором у Viber чи Telegram.',
};

export const ORG_ID = `${SITE_URL}/#organization`;
export const WEBSITE_ID = `${SITE_URL}/#website`;

export const INFO_PATH = '/dostavka-i-oplata';

export function formatUah(n: number): string {
  return `${Math.round(n).toLocaleString('uk-UA')} грн`;
}

const GENDER_ADJ: Record<string, string> = {
  men: 'чоловічі',
  women: 'жіночі',
  unisex: 'унісекс',
};

function numericSizes(sizes: string[]): number[] {
  return sizes
    .map((s) => parseFloat(String(s).replace(',', '.')))
    .filter((n) => !isNaN(n))
    .sort((a, b) => a - b);
}

export function sizeRange(sizes: string[]): string {
  const n = numericSizes(sizes);
  if (n.length === 0) return '';
  if (n[0] === n[n.length - 1]) return String(n[0]);
  return `${n[0]}–${n[n.length - 1]}`;
}

/** Fix a few supplier typos that would otherwise show on the page and in search. */
export function cleanMaterial(m: string): string {
  return (m || '')
    .replace(/Текстиь/g, 'Текстиль')
    .replace(/\bКожа\b/g, 'Шкіра')
    .replace(/\bСетка\b/g, 'Сітка')
    .replace(/\s+,/g, ',')
    .trim();
}

/** `<title>` for a product page; the layout template adds " | VEXARO". */
export function productTitle(p: Product): string {
  const g = GENDER_ADJ[p.gender] && p.gender !== 'unisex' ? ` ${GENDER_ADJ[p.gender]}` : '';
  return `${p.name}${g} — купити за ${formatUah(p.price)}`;
}

const GENDER_NEUT: Record<string, string> = { men: 'чоловіче', women: 'жіноче', unisex: 'унісекс' };
const SEASON_NEUT: Record<string, string> = { winter: 'зимове', demi: 'демісезонне', summer: 'літнє', all: 'всесезонне' };

export function productDescription(p: Product): string {
  const season = SEASON_NEUT[p.season] || '';
  const gender = GENDER_NEUT[p.gender] || '';
  const sizes = sizeRange(p.sizes);
  const parts = [
    `${p.name} (арт. ${p.sku}) — ${[gender, season].filter(Boolean).join(' ')} взуття ${p.brand}`.replace(/\s+/g, ' '),
    sizes ? `розміри ${sizes}` : '',
  ].filter(Boolean);
  return `${parts.join(', ')}. Ціна ${formatUah(p.price)}. Доставка Новою Поштою 1–2 дні, оплата після примірки.`;
}

/** One plain paragraph about the product for people and AI answers. Facts from the catalog only. */
export function productSummary(p: Product): string {
  const season = (p.seasonName || '').toLowerCase();
  const gender = ({ men: 'чоловіча', women: 'жіноча', unisex: 'унісекс' } as Record<string, string>)[p.gender] || '';
  const sizes = sizeRange(p.sizes);
  const material = cleanMaterial(p.material);
  const bits: string[] = [];
  bits.push(
    `${p.name} — ${gender ? `${gender} ` : ''}модель бренду ${p.brand}${season ? `, сезон: ${season}` : ''}.`
  );
  if (material) bits.push(`Матеріал верху: ${material.toLowerCase()}.`);
  if (sizes) bits.push(`Розміри в наявності: ${sizes}.`);
  bits.push(`Ціна у VEXARO — ${formatUah(p.price)}${p.oldPrice && p.oldPrice > p.price ? ` (раніше ${formatUah(p.oldPrice)})` : ''}.`);
  bits.push('Доставка Новою Поштою по Україні за 1–2 дні, оплата при отриманні після огляду та примірки у відділенні, 14 днів на обмін або повернення.');
  return bits.join(' ');
}

export const RETURN_POLICY = {
  '@type': 'MerchantReturnPolicy',
  '@id': `${SITE_URL}/#return-policy`,
  applicableCountry: 'UA',
  returnPolicyCountry: 'UA',
  returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
  merchantReturnDays: STORE.returnDays,
  returnMethod: 'https://schema.org/ReturnByMail',
  url: `${SITE_URL}${INFO_PATH}`,
};

export function organizationJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'OnlineStore',
    '@id': ORG_ID,
    name: STORE.name,
    url: SITE_URL,
    logo: {
      '@type': 'ImageObject',
      url: STORE.logo,
      width: 1024,
      height: 1024,
    },
    image: [STORE.logo, STORE.icon],
    description: STORE.about,
    email: STORE.email,
    telephone: STORE.phone,
    areaServed: { '@type': 'Country', name: 'Україна', identifier: 'UA' },
    currenciesAccepted: 'UAH',
    paymentAccepted: 'Накладений платіж (оплата при отриманні)',
    sameAs: [STORE.telegramChannel, STORE.threads],
    contactPoint: [
      {
        '@type': 'ContactPoint',
        contactType: 'customer service',
        telephone: STORE.phone,
        email: STORE.email,
        areaServed: 'UA',
        availableLanguage: ['uk'],
        hoursAvailable: {
          '@type': 'OpeningHoursSpecification',
          dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
          opens: '09:00',
          closes: '20:00',
        },
      },
    ],
    hasMerchantReturnPolicy: RETURN_POLICY,
  };
}

export function websiteJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': WEBSITE_ID,
    name: STORE.name,
    url: SITE_URL,
    inLanguage: 'uk-UA',
    publisher: { '@id': ORG_ID },
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${SITE_URL}/?search={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  };
}

export interface FaqItem {
  q: string;
  a: string;
}

export const GENERAL_FAQ: FaqItem[] = [
  {
    q: 'Як оплатити замовлення у VEXARO?',
    a: STORE.payment,
  },
  {
    q: 'Скільки триває доставка?',
    a: STORE.delivery,
  },
  {
    q: 'Чи можна приміряти взуття перед оплатою?',
    a: 'Так. Ви отримуєте посилку у відділенні Нової Пошти, оглядаєте та приміряєте пару і оплачуєте тільки якщо все підходить.',
  },
  {
    q: 'Чи можна обміняти розмір або повернути взуття?',
    a: STORE.returns,
  },
  {
    q: 'Як підібрати розмір?',
    a: STORE.sizing,
  },
  {
    q: 'Як зв’язатися з магазином?',
    a: `Viber і Telegram: ${STORE.phoneDisplay}, пошта: ${STORE.email}. Графік: ${STORE.hours}. Новинки щодня в Telegram-каналі @vexaro_ua.`,
  },
];

export function faqJsonLd(items: FaqItem[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((it) => ({
      '@type': 'Question',
      name: it.q,
      acceptedAnswer: { '@type': 'Answer', text: it.a },
    })),
  };
}

export interface ProductStats {
  count: number;
  minPrice: number;
  maxPrice: number;
  men: number;
  women: number;
  winter: number;
  sizes: string;
  topModels: string[];
}

const NOISE_WORDS = new Set([
  'x', 'black', 'white', 'grey', 'gray', 'brown', 'green', 'blue', 'red', 'beige', 'pink', 'silver', 'full',
  'new', 'gore-tex', 'goretex', 'gore', 'tex', 'termo', 'running', 'mens', 'womens', 'low', 'high', 'mid',
]);

/** Most common model lines in a list, e.g. "Air Max", "9060", by the first words after the brand. */
export function topModelLines(products: Product[], brandName?: string, limit = 6): string[] {
  const counts = new Map<string, { labels: Map<string, number>; n: number }>();
  const brandWords = new Set(
    (brandName || '')
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean)
  );
  for (const p of products) {
    const words = p.name
      .replace(/^(кросівки|кеди|черевики|уггі)\s+/i, '')
      .replace(/[()|/]/g, ' ')
      .replace(/\b(XT)-\s+(\d)/i, '$1-$2')
      .split(/\s+/)
      .filter(Boolean);
    let i = 0;
    while (i < words.length && (brandWords.has(words[i].toLowerCase()) || NOISE_WORDS.has(words[i].toLowerCase()))) i++;
    if (i >= words.length) continue;
    const first = words[i];
    let picked: string[];
    if (/\d/.test(first)) {
      picked = [first];
    } else {
      const second = words[i + 1];
      picked = second && !NOISE_WORDS.has(second.toLowerCase()) && !/[а-яіїєґ]/i.test(second) ? [first, second] : [first];
    }
    const line = picked.join(' ');
    if (line.length < 2 || /[а-яіїєґ]/i.test(line)) continue;
    const key = picked
      .map((w) => w.toLowerCase().replace(/[^a-z0-9]/g, ''))
      .sort()
      .join('');
    const cur = counts.get(key) || { labels: new Map<string, number>(), n: 0 };
    cur.n++;
    cur.labels.set(line, (cur.labels.get(line) || 0) + 1);
    counts.set(key, cur);
  }
  return Array.from(counts.values())
    .filter((c) => c.n >= 3)
    .sort((a, b) => b.n - a.n)
    .slice(0, limit)
    .map((c) => Array.from(c.labels.entries()).sort((a, b) => b[1] - a[1])[0][0]);
}

export function statsFor(products: Product[], brandName?: string): ProductStats {
  const prices = products.map((p) => p.price).filter((n) => n > 0);
  const allSizes = new Set<string>();
  products.forEach((p) => p.sizes.forEach((s) => allSizes.add(s)));
  return {
    count: products.length,
    minPrice: prices.length ? Math.min(...prices) : 0,
    maxPrice: prices.length ? Math.max(...prices) : 0,
    men: products.filter((p) => p.gender === 'men').length,
    women: products.filter((p) => p.gender === 'women').length,
    winter: products.filter((p) => p.season === 'winter').length,
    sizes: sizeRange(Array.from(allSizes)),
    topModels: topModelLines(products, brandName),
  };
}

export function modelsWord(n: number): string {
  const n10 = n % 10;
  const n100 = n % 100;
  if (n10 === 1 && n100 !== 11) return 'модель';
  if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return 'моделі';
  return 'моделей';
}

export function brandFaq(brand: string, s: ProductStats): FaqItem[] {
  const items: FaqItem[] = [
    {
      q: `Скільки коштують кросівки ${brand} у VEXARO?`,
      a: `Зараз у каталозі ${s.count} ${modelsWord(s.count)} ${brand} за ціною від ${formatUah(s.minPrice)} до ${formatUah(s.maxPrice)}. Ціни на сайті актуальні, оплата тільки при отриманні.`,
    },
  ];
  if (s.sizes) {
    items.push({
      q: `Які розміри ${brand} є в наявності?`,
      a: `У каталозі є розміри ${s.sizes}; точні розміри для кожної моделі показані на її сторінці. ${STORE.sizing}`,
    });
  }
  if (s.topModels.length > 0) {
    items.push({
      q: `Які моделі ${brand} є в каталозі?`,
      a: `Найбільше в наявності моделей ${s.topModels.map((m) => `${brand} ${m}`).join(', ')}.`,
    });
  }
  items.push(
    {
      q: `Як замовити ${brand} з доставкою по Україні?`,
      a: `Оберіть модель і розмір, оформіть замовлення на сайті без передоплати. ${STORE.delivery} ${STORE.payment}`,
    },
    {
      q: 'Чи можна обміняти розмір або повернути пару?',
      a: STORE.returns,
    }
  );
  return items;
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: it.name,
      item: `${SITE_URL}${it.path}`,
    })),
  };
}

export function itemListJsonLd(products: Product[], name?: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    ...(name ? { name } : {}),
    itemListElement: products.map((p, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: p.name,
      url: `${SITE_URL}/product/${p.slug}`,
    })),
  };
}

/** Escape `<` so product names can never close the JSON-LD script tag. */
export function jsonLdString(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
