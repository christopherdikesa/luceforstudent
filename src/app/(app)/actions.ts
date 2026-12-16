'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

export async function signOut() {
  await (await createClient()).auth.signOut()
  redirect('/login')
}

export async function createSubject(formData: FormData) {
  const name = String(formData.get('name') ?? '').trim()
  if (!name) return
  const { data, error } = await (await createClient()).from('subjects').insert({ name }).select('id').single()
  if (error || !data) return
  revalidatePath('/', 'layout')
  redirect(`/s/${data.id}`)
}

export async function createPage(subjectId: string) {
  const { data, error } = await (await createClient()).from('pages').insert({ subject_id: subjectId, title: 'Sans titre' }).select('id').single()
  if (error || !data) return
  revalidatePath('/', 'layout')
  redirect(`/p/${data.id}`)
}

export async function addTask(formData: FormData) {
  const title = String(formData.get('title') ?? '').trim()
  const due = String(formData.get('due') ?? '')
  if (!title) return
  await (await createClient()).from('tasks').insert({ title, due_date: due || null })
  revalidatePath('/today')
}

export async function toggleTask(id: string, done: boolean) {
  await (await createClient()).from('tasks').update({ done }).eq('id', id)
  revalidatePath('/today')
}

type Table = 'subjects' | 'pages'
const allowed = (t: string): t is Table => t === 'subjects' || t === 'pages'

export async function rename(table: Table, id: string, formData: FormData) {
  const value = String(formData.get('name') ?? '').trim().slice(0, 120)
  if (!allowed(table) || !value) return
  const db = await createClient()
  await db.from(table).update(table === 'subjects' ? { name: value } : { title: value }).eq('id', id)
  revalidatePath('/', 'layout')
}

export async function remove(table: Table, id: string) {
  if (!allowed(table)) return
  await (await createClient()).from(table).delete().eq('id', id)
  revalidatePath('/', 'layout')
  redirect('/subjects')
}

export async function setLevel(formData: FormData) {
  const level = formData.get('level') === 'eleve' ? 'eleve' : 'etudiant'
  const db = await createClient()
  const { data: { user } } = await db.auth.getUser()
  if (user) await db.from('profiles').update({ level }).eq('id', user.id)
  revalidatePath('/subjects')
}
