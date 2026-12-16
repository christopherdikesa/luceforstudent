import { signIn, signUp } from './actions'

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string; info?: string }> }) {
  const query = await searchParams
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-5 px-6">
      <img src="/luce-logo.png" alt="" className="h-14 w-14 rounded-full object-cover" />
      <h1 className="text-3xl font-extrabold">Bienvenue sur Luce</h1>
      {query.error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{query.error}</p>}
      {query.info && <p role="status" className="rounded-xl bg-leafsoft p-3 text-sm text-ink">{query.info}</p>}
      <form className="flex flex-col gap-3">
        <label className="text-sm font-bold" htmlFor="email">Email</label>
        <input id="email" name="email" type="email" required autoComplete="email" className="min-h-[44px] rounded-xl border border-line bg-white px-3" />
        <label className="text-sm font-bold" htmlFor="password">Mot de passe</label>
        <input id="password" name="password" type="password" required minLength={8} autoComplete="current-password" className="min-h-[44px] rounded-xl border border-line bg-white px-3" />
        <button formAction={signIn} className="mt-2 min-h-[44px] rounded-xl bg-leaf font-extrabold text-white">Me connecter</button>
        <button formAction={signUp} className="min-h-[44px] rounded-xl border border-line bg-white font-extrabold">Créer mon compte</button>
      </form>
    </main>
  )
}
