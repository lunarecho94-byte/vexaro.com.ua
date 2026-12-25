import { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/config';

const DISALLOW = [
  '/checkout',
  '/thank-you',
  '/api/',
  // Filter combinations that only repeat catalog pages
  '/*?*sort=',
  '/*?*size=',
  '/*?*minPrice=',
  '/*?*maxPrice=',
  '/*?*search=',
];

// Search and AI answer crawlers we want to read the shop (named so the rule is explicit)
const AI_AND_SEARCH_BOTS = [
  'Googlebot',
  'Bingbot',
  'Google-Extended',
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'PerplexityBot',
  'Perplexity-User',
  'ClaudeBot',
  'Claude-SearchBot',
  'Claude-User',
  'Applebot',
  'Applebot-Extended',
  'DuckAssistBot',
  'Meta-ExternalAgent',
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: AI_AND_SEARCH_BOTS,
        allow: '/',
        disallow: DISALLOW,
      },
      {
        userAgent: '*',
        allow: '/',
        disallow: DISALLOW,
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
