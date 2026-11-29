import { articles } from '../../dist/learn.js';
import { JournalHeader } from '../../components/JournalHeader';
export const metadata = { title: 'Knowledge centre', description: 'Practical lessons on options, probability, backtesting and trading psychology.' };
export default function ArticleIndex() {
  return <><JournalHeader/><main className="mx-auto max-w-5xl px-6 py-12"><h1 className="text-4xl font-bold tracking-tight">Knowledge centre</h1>
    <div className="grid gap-6 sm:grid-cols-2">{articles.map(a => <article className="rounded-xl border border-solid border-slate-200 p-6" key={a.slug}>
      <span className="text-sm font-semibold text-emerald-700">{a.category}</span><h2 className="text-2xl"><a className="text-slate-900" href={'/blog/'+a.slug}>{a.title}</a></h2><p className="leading-7 text-slate-600">{a.blurb}</p>
    </article>)}</div></main></>;
}
