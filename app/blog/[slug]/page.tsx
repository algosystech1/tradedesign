import type {Metadata} from 'next';
import {notFound} from 'next/navigation';
import {articles} from '../../../dist/learn.js';
import {JournalHeader} from '../../../components/JournalHeader';
import {Button} from '../../../components/ui/button';

type ArticleRoute = { params: Promise<{slug:string}> };
export const dynamicParams = false;
export function generateStaticParams() { return articles.map(a=>({slug:a.slug})); }
export async function generateMetadata({params}:ArticleRoute):Promise<Metadata> {
  const {slug} = await params;
  const article = articles.find(a=>a.slug===slug);
  if (!article) notFound();
  return {title:article.title,description:article.blurb,openGraph:{type:'article',title:article.title,description:article.blurb}};
}
export default async function ArticlePage({params}:ArticleRoute) {
  const {slug} = await params;
  const article = articles.find(a=>a.slug===slug);
  if (!article) notFound();
  return <><JournalHeader/><main className="mx-auto max-w-3xl px-6 py-12">
    <article><p className="font-semibold text-emerald-700">{article.category}</p><h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{article.title}</h1>
      <p className="text-xl leading-8 text-slate-600">{article.blurb}</p>
      {article.topics.map(([heading,body])=><section className="my-9" key={heading}><h2 className="text-2xl font-semibold">{heading}</h2><p className="leading-8">{body}</p></section>)}
      {article.source && <p><a className="text-emerald-700" href={article.source[1]}>{article.source[0]}</a></p>}
    </article>
    <div className="mt-10 flex flex-wrap gap-4"><Button asChild><a href={'/#article/'+slug}>Open interactive lesson</a></Button><Button asChild variant="outline"><a href="/blog">All articles</a></Button></div>
  </main></>;
}
