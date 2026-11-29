import type {MetadataRoute} from 'next';
import {articles} from '../dist/learn.js';
export default function sitemap():MetadataRoute.Sitemap {
  const origin = process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? 'https://'+process.env.VERCEL_PROJECT_PRODUCTION_URL : '');
  if (!origin) return [];
  return ['/', '/blog', ...articles.map(a=>'/blog/'+a.slug)].map(path=>({url:new URL(path,origin).href}));
}
