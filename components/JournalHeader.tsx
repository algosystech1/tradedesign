export function JournalHeader() {
  return <header className="border-b border-solid border-slate-200">
    <nav aria-label="Journal navigation" className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-6 py-5">
      <a href="/" className="flex items-center gap-2 text-2xl font-bold tracking-tight text-slate-900 no-underline"><img alt="" width="32" height="30" src="/assets/mark.svg"/>TradeDesign</a>
      <a className="font-medium text-emerald-700" href="/blog">Knowledge centre</a>
    </nav>
  </header>;
}
