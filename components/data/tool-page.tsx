import Link from 'next/link'
import { ArrowLeft, Database } from 'lucide-react'
import { SiteFooter } from '@/components/site-footer'
import '@/app/data/data-tools.css'
export function ToolPage({ number, title, accent, description, children }: { number: string; title: string; accent: string; description: string; children: React.ReactNode }) {
  return <><main id="main" className="page-in relative z-10 mx-auto max-w-7xl px-5 pb-24 pt-32 md:px-8 md:pt-40"><Link href="/data" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-lime"><ArrowLeft className="size-4" aria-hidden /> Data Science</Link><div className="mt-9 flex flex-wrap items-center justify-between gap-4"><p className="flex items-center gap-2 font-mono text-xs uppercase tracking-[.18em] text-lime"><Database className="size-4" aria-hidden /> Data workspace / {number}</p><span className="rounded-full border border-border px-3 py-1.5 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Your CSV · Real calculations · Optional Gemini</span></div><h1 className="mt-5 text-4xl font-medium leading-tight tracking-tight md:text-6xl">{title} <span className="font-serif italic text-lime">{accent}</span></h1><p className="mt-5 max-w-3xl text-lg leading-relaxed text-muted-foreground">{description}</p><div className="mt-9">{children}</div></main><SiteFooter /></>
}
