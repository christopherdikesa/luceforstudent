import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export default async function Home() {
  const { data: { user } } = await (await createClient()).auth.getUser()
  if (user) redirect('/today')
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-6 px-6">
      <img src="/luce-logo.png" alt="" className="h-20 w-20 rounded-full object-cover" />
      <h1 className="text-4xl font-extrabold leading-tight">Dépose ton cours.<br />Luce t’aide à le comprendre et à le retenir.</h1>
      <p className="text-lg text-muted">Tes notes, tes documents et ton tuteur au même endroit. Ce que tu écris est gardé sur ton appareil si la connexion coupe.</p>
      <Link href="/login" className="w-fit rounded-xl bg-leaf px-6 py-3 font-extrabold text-white">Commencer</Link>
    </main>
  )
}
