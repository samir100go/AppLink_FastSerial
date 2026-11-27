/*
  Grey shapes shown for a split second while a page loads (the reviews page and the booking page),
  so moving to the page always feels instant.
*/

// The grey placeholder: a top bar, then a couple of content blocks
export function PagePlaceholder() {
  return (
    <main aria-busy="true" className="min-h-dvh bg-white">
      <div className="flex items-center gap-3 border-b border-line-soft px-3 py-3.5">
        <div className="h-8 w-8 rounded-full bg-quote" />
        <div className="h-4 w-40 rounded bg-quote" />
      </div>
      <div className="flex flex-col gap-3 px-4 py-6">
        <div className="h-10 w-20 rounded bg-quote" />
        <div className="h-24 rounded-xl bg-quote" />
      </div>
    </main>
  );
}
