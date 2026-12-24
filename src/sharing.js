import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.replace(/\/+$/, '')
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabase = supabaseUrl && supabaseAnonKey
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null

export const sharingEnabled = Boolean(supabase)

export async function getBookIdeas() {
  if (!supabase) return []

  const { data, error } = await supabase.rpc('get_public_ideas')
  if (error) throw new Error(`Could not load shared ideas: ${error.message}`)
  return data
}

async function ensureWriterSession() {
  if (!supabase) throw new Error('Online sharing is not configured yet.')

  const { data: { session }, error: sessionError } = await supabase.auth.getSession()
  if (sessionError) throw new Error(`Could not check the sharing session: ${sessionError.message}`)
  if (session) return

  const { error } = await supabase.auth.signInAnonymously()
  if (error) throw new Error(`Could not start a writing session: ${error.message}`)
}

export async function saveIdea(pageNumber, message) {
  if (pageNumber !== null && (!Number.isInteger(pageNumber) || pageNumber < 7)) {
    throw new Error('This writing page number is invalid.')
  }
  if (message.length > 2000) throw new Error('Ideas must be 2,000 characters or fewer.')
  await ensureWriterSession()

  const { data, error } = await supabase.rpc('save_guest_idea', {
    p_page_number: pageNumber,
    p_message: message.trim(),
  })
  if (error) throw new Error(`Could not save your idea: ${error.message}`)
  return data
}

export async function getOwnerIdeas() {
  if (!supabase) throw new Error('Online sharing is not configured yet.')

  const { data: { user }, error: userError } = await supabase.auth.getUser()
  if (userError) throw new Error(`Could not check the owner account: ${userError.message}`)
  if (!user || user.is_anonymous) throw new Error('Sign in with the owner account to view friends’ ideas.')

  const { data, error } = await supabase
    .from('friend_ideas')
    .select('id, message, page_number, updated_at')
    .order('page_number', { ascending: true })
  if (error) throw new Error(`Could not load friends’ ideas: ${error.message}`)
  return data
}

export async function deleteFriendIdea(pageNumber) {
  if (!supabase) throw new Error('Online sharing is not configured yet.')
  if (!Number.isInteger(pageNumber) || pageNumber < 7) {
    throw new Error('This page number is invalid.')
  }

  const { error } = await supabase.rpc('delete_friend_idea', {
    p_page_number: pageNumber,
  })
  if (error) throw new Error(`Could not remove this idea: ${error.message}`)
}
