'use server'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

const field = (f: FormData, k: string) => String(f.get(k) ?? '').trim()

export async function signIn(formData: FormData) {
  const { error } = await (await createClient()).auth.signInWithPassword({ email: field(formData, 'email'), password: field(formData, 'password') })
  if (error) redirect('/login?error=' + encodeURIComponent('Email ou mot de passe incorrect.'))
  redirect('/today')
}

export async function signUp(formData: FormData) {
  const password = field(formData, 'password')
  if (password.length < 8) redirect('/login?error=' + encodeURIComponent('Choisis un mot de passe d’au moins 8 caractères.'))
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'
  const { data, error } = await (await createClient()).auth.signUp({ email: field(formData, 'email'), password, options: { emailRedirectTo: `${site}/auth/callback` } })
  if (error) redirect('/login?error=' + encodeURIComponent('Impossible de créer ce compte. Vérifie l’adresse email.'))
  if (data.session) redirect('/today')
  redirect('/login?info=' + encodeURIComponent('Ouvre l’email que nous venons d’envoyer pour confirmer ton compte.'))
}
