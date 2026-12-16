import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import Manage from '@/components/Manage'
import Editor from '@/components/Editor'

export const dynamic = 'force-dynamic'

export default async function PageView({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { data: page } = await (await createClient()).from('pages').select('id,title,content,updated_at,subject_id').eq('id', id).maybeSingle()
  if (!page) notFound()
  return (
    <>
      <Editor key={page.id} id={page.id} subjectId={page.subject_id} initialTitle={page.title} initialContent={page.content} updatedAt={page.updated_at} />
      <div className="mx-auto mt-6 max-w-2xl"><Manage table="pages" id={page.id} name={page.title} /></div>
    </>
  )
}
