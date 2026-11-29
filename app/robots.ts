import type {MetadataRoute} from 'next';
export default function robots():MetadataRoute.Robots {
  const origin=process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? 'https://'+process.env.VERCEL_PROJECT_PRODUCTION_URL : '');
  return {rules:{userAgent:'*',allow:'/',disallow:['/dashboard','/admin','/profile']},...(origin?{sitemap:new URL('/sitemap.xml',origin).href}:{})};
}
