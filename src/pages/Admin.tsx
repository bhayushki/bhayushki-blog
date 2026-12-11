import { ArrowLeft, Check, Database, FileText, ImagePlus, Loader2, Lock, LogOut, Pencil, Plus, ShieldCheck, Trash2, Upload, UserRound, Users } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FormEvent, type TextareaHTMLAttributes } from 'react'
import { Link } from 'react-router'

import { Badge, Button, Container, Field, Input, Select } from '../components/ui'
import { AUTHORS, CATEGORIES, categoryLabel, PHOTOS, slugify, type CategoryId, type Cover, type PhotoKey, type Post } from '../data'
import { api, type PublicAdmin } from '../lib/api'
import { prepareImage } from '../lib/image'
import { useMeta } from '../lib/meta'
import { blocksFromText, textFromBlocks } from '../lib/postText'
import { usePostsState } from '../lib/sitePosts'
import { useUi } from '../lib/ui'

/*
  /admin — the admin desk, backed by D1.

  The first visit sets the password for the seeded owner account, "Admin".
  After that, admins sign in with an email or username. Every account can
  publish, edit and delete posts. Only the owner can see and edit the team
  slots.
*/
const fieldCls =
  'min-h-[132px] w-full rounded-control border border-line-strong bg-elevated px-4 py-3 font-mono text-[14px] leading-[1.7] text-ink transition-[border-color,box-shadow] duration-200 outline-none placeholder:text-faint focus:border-accent focus:shadow-[0_0_0_4px_color-mix(in_oklab,var(--accent)_18%,transparent)]'

function BodyInput(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={fieldCls} />
}

type Session = { loading: boolean; db: boolean; setup: boolean; admin: PublicAdmin | null }

export function Admin() {
  useMeta({ title: 'Admin desk', description: 'Publish and edit posts.' })
  const [session, setSession] = useState<Session>({ loading: true, db: false, setup: false, admin: null })

  useEffect(() => {
    let live = true
    api
      .me()
      .then((me) => live && setSession({ loading: false, db: me.db, setup: me.setup, admin: me.admin }))
      .catch(() => live && setSession({ loading: false, db: false, setup: false, admin: null }))
    return () => {
      live = false
    }
  }, [])

  return (
    <Container className="pt-8 pb-20 sm:pt-12">
      <div className="mx-auto max-w-[980px]">
        <div className="mb-8 inline-flex items-center gap-2 rounded-full bg-accent-soft px-3.5 py-1.5 text-[12px] font-bold tracking-[0.06em] text-accent uppercase">
          <ShieldCheck className="size-3.5" /> Admin desk
        </div>
        {session.loading ? (
          <div className="flex items-center gap-3 text-[15px] text-muted">
            <Loader2 className="size-4 animate-spin" /> Checking your session…
          </div>
        ) : !session.db ? (
          <NoDatabase />
        ) : session.admin ? (
          <Dashboard
            admin={session.admin}
            onSignedOut={() => setSession((s) => ({ ...s, admin: null, setup: false }))}
            onAdminChange={(admin) => setSession((s) => ({ ...s, admin }))}
          />
        ) : (
          <Gate setup={session.setup} onAuthed={(admin) => setSession((s) => ({ ...s, admin, setup: false }))} />
        )}
      </div>
    </Container>
  )
}

function NoDatabase() {
  return (
    <div className="mx-auto max-w-[560px] rounded-dialog bg-elevated p-6 ring-1 ring-line sm:p-8">
      <span className="grid size-12 place-items-center rounded-card bg-warn-soft text-warn">
        <Database className="size-6" />
      </span>
      <h1 className="mt-5 text-[27px] leading-tight font-bold tracking-[-0.02em]">The database is not connected</h1>
      <p className="mt-2 text-[15px] leading-relaxed text-muted">
        The site is showing the imported posts. Sign-in and publishing need the D1 database; connect it in Cloudflare and add the binding. See
        MIGRATION.md for the exact steps.
      </p>
      <Link to="/blog" className="mt-6 inline-flex min-h-10 items-center text-[14.5px] font-semibold text-accent hover:underline">
        Back to the blog
      </Link>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Sign in / first-run setup
// ---------------------------------------------------------------------------
function Gate({ setup, onAuthed }: { setup: boolean; onAuthed: (admin: PublicAdmin) => void }) {
  return (
    <div className="mx-auto max-w-[460px]">
      <div className="rounded-dialog bg-elevated p-6 ring-1 ring-line sm:p-8">
        <span className="grid size-12 place-items-center rounded-card bg-accent-soft text-accent">
          <Lock className="size-6" />
        </span>
        <h1 className="mt-5 text-[27px] leading-tight font-bold tracking-[-0.02em]">{setup ? 'Set up your admin account' : 'Admin sign in'}</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-muted">
          {setup ? 'Choose the password for the owner account. You can change it later.' : 'Use the email or username and the password for your admin account.'}
        </p>
        {setup ? (
          <>
            <p className="mt-4 rounded-control bg-surface px-4 py-3 text-[14px] text-ink-2">
              <span className="font-semibold text-ink">Admin</span> · owner account
            </p>
            <SetupForm onAuthed={onAuthed} />
          </>
        ) : (
          <LoginForm onAuthed={onAuthed} />
        )}
        <p className="mt-6 border-t border-line pt-4 text-[12.5px] leading-relaxed text-muted">
          Accounts live in the site database, so the team can sign in from any device.
        </p>
      </div>
    </div>
  )
}

function SetupForm({ onAuthed }: { onAuthed: (admin: PublicAdmin) => void }) {
  const { toast } = useUi()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (password.length < 8) return setError('Use at least 8 characters.')
    if (password !== confirm) return setError('The two passwords do not match.')
    setBusy(true)
    try {
      const res = await api.setup(password)
      onAuthed(res.admin)
      toast('Admin account is ready')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the password.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="mt-5 space-y-4">
      <Field label="Password" hint="At least 8 characters." error={error || undefined}>
        {(ids) => <Input {...ids} type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} />}
      </Field>
      <Field label="Confirm password">
        {(ids) => <Input {...ids} type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />}
      </Field>
      <Button type="submit" size="lg" className="w-full" loading={busy}>
        Create account and sign in
      </Button>
    </form>
  )
}

function LoginForm({ onAuthed }: { onAuthed: (admin: PublicAdmin) => void }) {
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const res = await api.signIn(identifier, password)
      onAuthed(res.admin)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="mt-5 space-y-4">
      <Field label="Email or username">
        {(ids) => (
          <Input {...ids} autoComplete="username" required value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="Email or username" />
        )}
      </Field>
      <Field label="Password" error={error || undefined}>
        {(ids) => <Input {...ids} type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />}
      </Field>
      <Button type="submit" size="lg" className="w-full" loading={busy}>
        Sign in
      </Button>
    </form>
  )
}

// ---------------------------------------------------------------------------
// Desk
// ---------------------------------------------------------------------------
function Dashboard({ admin, onSignedOut, onAdminChange }: { admin: PublicAdmin; onSignedOut: () => void; onAdminChange: (admin: PublicAdmin) => void }) {
  const isOwner = admin.role === 'owner'
  const [tab, setTab] = useState<'posts' | 'team' | 'account'>('posts')
  const [editing, setEditing] = useState<Post | 'new' | null>(null)
  const { posts, refresh } = usePostsState()
  const { toast } = useUi()

  const signOut = async () => {
    await api.signOut().catch(() => {})
    setEditing(null)
    setTab('posts')
    onSignedOut()
    toast('Signed out')
  }

  return (
    <div>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-lift text-[34px] leading-tight font-bold tracking-[-0.025em] sm:text-[40px]">Admin</h1>
          <p className="mt-1.5 text-[15px] text-muted">
            Signed in as <span className="font-semibold text-ink">{admin.username}</span>
            {admin.role === 'owner' ? ' (owner)' : ''}
          </p>
        </div>
        <Button variant="secondary" onClick={signOut}>
          <LogOut className="size-4" /> Sign out
        </Button>
      </header>

      {!editing && (
        <div className="mt-7 flex gap-1 border-b border-line">
          {(isOwner
            ? [
                ['posts', 'Posts', <FileText key="f" className="size-4" />],
                ['team', 'Team', <Users key="u" className="size-4" />],
                ['account', 'Account', <UserRound key="a" className="size-4" />],
              ]
            : [
                ['posts', 'Posts', <FileText key="f" className="size-4" />],
                ['account', 'Account', <UserRound key="a" className="size-4" />],
              ]
          ).map(([id, label, icon]) => (
            <button
              key={id as string}
              type="button"
              onClick={() => setTab(id as 'posts' | 'team')}
              aria-pressed={tab === id}
              className={`-mb-px flex min-h-11 items-center gap-2 border-b-2 px-4 text-[15px] font-semibold transition-colors ${
                tab === id ? 'border-brand text-ink' : 'border-transparent text-muted hover:text-ink'
              }`}
            >
              {icon} {label}
              {id === 'posts' && <span className="text-[12.5px] font-medium text-faint tabular-nums">{posts.length}</span>}
            </button>
          ))}
        </div>
      )}

      <div className="mt-7">
        {editing ? (
          <Editor post={editing} posts={posts} onClose={() => setEditing(null)} onSaved={refresh} />
        ) : tab === 'team' && isOwner ? (
          <TeamPanel me={admin} />
        ) : tab === 'account' ? (
          <AccountPanel me={admin} onSaved={onAdminChange} />
        ) : (
          <PostsPanel posts={posts} onNew={() => setEditing('new')} onEdit={(p) => setEditing(p)} onChanged={refresh} />
        )}
      </div>
    </div>
  )
}

function PostsPanel({ posts, onNew, onEdit, onChanged }: { posts: Post[]; onNew: () => void; onEdit: (post: Post) => void; onChanged: () => Promise<void> }) {
  const { toast } = useUi()
  const [confirming, setConfirming] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const remove = async (post: Post) => {
    setBusy(post.slug)
    try {
      const result = await api.deletePost(post.slug)
      await onChanged()
      toast(result.github?.synced ? 'Post deleted and removed from GitHub' : 'Post deleted')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not delete the post.')
    } finally {
      setBusy(null)
      setConfirming(null)
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-[540px] text-[15px] leading-relaxed text-muted">
          Publish a post and it appears on the blog, topic and tag pages, search and the home page. Every publish also saves the post and its images to GitHub.
        </p>
        <Button onClick={onNew}>
          <Plus className="size-4" /> New post
        </Button>
      </div>

      <div className="mt-6 overflow-hidden rounded-media ring-1 ring-line">
        {posts.length === 0 ? (
          <div className="bg-surface px-6 py-14 text-center">
            <span className="mx-auto grid size-12 place-items-center rounded-full bg-elevated text-muted shadow-card">
              <FileText className="size-5" />
            </span>
            <p className="mt-4 text-[17px] font-semibold">No posts yet</p>
            <Button className="mt-5" variant="secondary" onClick={onNew}>
              <Plus className="size-4" /> Write the first post
            </Button>
          </div>
        ) : (
          <ul className="divide-y divide-line bg-elevated">
            {posts.map((post) => (
              <li key={post.slug} className="flex flex-wrap items-center gap-3 px-4 py-4 sm:flex-nowrap sm:px-5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link to={`/blog/${post.slug}`} className="title-link text-[16px] leading-snug font-semibold text-ink">
                      {post.title}
                    </Link>
                    <Badge tone="tip">Published</Badge>
                  </div>
                  <p className="mt-1 text-[13px] text-muted">
                    {categoryLabel(post.category)} · {post.date}
                  </p>
                </div>
                <div className="flex w-full shrink-0 items-center justify-end gap-1 sm:w-auto">
                  <Link to={`/blog/${post.slug}`} className="inline-flex h-10 items-center rounded-control px-3 text-[14px] font-semibold text-accent hover:bg-surface-2">
                    View
                  </Link>
                  <Button size="sm" variant="secondary" onClick={() => onEdit(post)}>
                    <Pencil className="size-3.5" /> Edit
                  </Button>
                  {confirming === post.slug ? (
                    <>
                      <Button size="sm" variant="danger" loading={busy === post.slug} onClick={() => remove(post)}>
                        <Check className="size-3.5" /> Confirm
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setConfirming(null)}>
                        Cancel
                      </Button>
                    </>
                  ) : (
                    <Button size="sm" variant="ghost" aria-label={`Delete ${post.title}`} onClick={() => setConfirming(post.slug)}>
                      <Trash2 className="size-4" />
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="mt-4 text-[13px] text-muted">Deleting a post removes it from the database. You cannot undo it.</p>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Editor
// ---------------------------------------------------------------------------
const PHOTO_OPTIONS = (Object.keys(PHOTOS) as PhotoKey[]).map((key) => ({
  value: `photo:${key}`,
  label: key.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase()),
}))
const ART_OPTIONS = [1, 2, 3, 4, 5].map((n) => ({ value: `art:${n}`, label: `Generated artwork ${n}` }))

const coverToValue = (c: Cover | undefined) => (!c ? 'art:1' : 'photo' in c ? `photo:${c.photo}` : 'src' in c ? 'keep' : `art:${c.art}`)
const valueToCover = (v: string, current: Cover | undefined, title: string): Cover => {
  if (v === 'keep' && current) return current
  if (v.startsWith('src:')) return { src: v.slice(4), alt: title }
  if (v.startsWith('photo:')) return { photo: v.slice(6) as PhotoKey, alt: title }
  return { art: Number(v.slice(4)) || 1, alt: title }
}

function Editor({ post, posts, onClose, onSaved }: { post: Post | 'new'; posts: Post[]; onClose: () => void; onSaved: () => Promise<void> }) {
  const editing = post === 'new' ? null : post
  const { toast } = useUi()

  const [title, setTitle] = useState(editing?.title ?? '')
  const [slug, setSlug] = useState(editing?.slug ?? '')
  const [slugTouched, setSlugTouched] = useState(!!editing)
  const [dek, setDek] = useState(editing?.dek ?? '')
  const [category, setCategory] = useState<CategoryId>(editing?.category ?? 'blog')
  const [author, setAuthor] = useState(editing?.author ?? 'bhayushki')
  const [date, setDate] = useState(editing?.date ?? new Date().toISOString().slice(0, 10))
  const [tags, setTags] = useState(editing?.tags.join(', ') ?? '')
  const [cover, setCover] = useState(coverToValue(editing?.cover))
  const [body, setBody] = useState(editing ? textFromBlocks(editing.body) : '')
  const [errors, setErrors] = useState<Record<string, string | undefined>>({})
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState<'body' | 'cover' | null>(null)
  const bodyFiles = useRef<HTMLInputElement>(null)
  const coverFile = useRef<HTMLInputElement>(null)

  const usedSlugs = useMemo(() => new Set(posts.filter((p) => p.slug !== editing?.slug).map((p) => p.slug)), [posts, editing?.slug])
  const finalSlug = slugTouched ? slug : slugify(title)

  const save = async (e: FormEvent) => {
    e.preventDefault()
    const next: Record<string, string | undefined> = {}
    const trimmed = title.trim()
    if (trimmed.length < 3) next.title = 'Add a title (at least 3 characters).'
    if (!finalSlug) next.slug = 'Add a URL slug.'
    else if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(finalSlug)) next.slug = 'Use lowercase letters, numbers and single hyphens.'
    else if (usedSlugs.has(finalSlug)) next.slug = 'Another post already uses this slug.'
    if (dek.trim().length < 10) next.dek = 'Add a short summary for cards and search.'
    if (!date) next.date = 'Choose a date.'
    const blocks = blocksFromText(body)
    if (!blocks.length) next.body = 'Write at least one paragraph.'
    setErrors(next)
    if (Object.keys(next).length) return

    const nextPost: Post = {
      slug: finalSlug,
      title: trimmed,
      dek: dek.trim(),
      category,
      section: 'blog',
      tags: tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 12),
      author,
      date,
      cover: valueToCover(cover, editing?.cover, trimmed),
      body: blocks,
    }
    setBusy(true)
    try {
      const result = await api.savePost(nextPost)
      await onSaved()
      const saved = result.github?.synced ? ' and copied to GitHub' : ' (GitHub not connected)'
      toast(`${editing ? 'Post updated' : 'Post published'}${saved}`)
      onClose()
    } catch (err) {
      setErrors({ form: err instanceof Error ? err.message : 'Could not save the post.' })
    } finally {
      setBusy(false)
    }
  }

  const addImages = async (files: FileList | null) => {
    if (!files?.length) return
    setUploading('body')
    setErrors((e) => ({ ...e, form: undefined }))
    try {
      let next = body.trimEnd()
      for (const file of Array.from(files)) {
        const { url } = await api.uploadImage(await prepareImage(file))
        const alt = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim() || 'Image'
        next = `${next}\n\n![${alt}](${url})`
      }
      setBody(next.trim())
      toast(files.length > 1 ? `${files.length} images added` : 'Image added')
    } catch (err) {
      setErrors((e) => ({ ...e, form: err instanceof Error ? err.message : 'Could not upload the image.' }))
    } finally {
      setUploading(null)
      if (bodyFiles.current) bodyFiles.current.value = ''
    }
  }

  const addCover = async (files: FileList | null) => {
    const file = files?.[0]
    if (!file) return
    setUploading('cover')
    setErrors((e) => ({ ...e, form: undefined }))
    try {
      const { url } = await api.uploadImage(await prepareImage(file))
      setCover(`src:${url}`)
      toast('Cover image added')
    } catch (err) {
      setErrors((e) => ({ ...e, form: err instanceof Error ? err.message : 'Could not upload the image.' }))
    } finally {
      setUploading(null)
      if (coverFile.current) coverFile.current.value = ''
    }
  }

  return (
    <form onSubmit={save}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={onClose} className="inline-flex min-h-10 items-center gap-1.5 text-[14.5px] font-semibold text-muted hover:text-ink">
          <ArrowLeft className="size-4" /> All posts
        </button>
        <div className="flex gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={busy}>
            {editing ? 'Save changes' : 'Publish post'}
          </Button>
        </div>
      </div>

      <h1 className="text-lift mt-4 text-[30px] leading-tight font-bold tracking-[-0.02em]">{editing ? 'Edit post' : 'New post'}</h1>

      <div className="mt-6 space-y-5 rounded-media bg-elevated p-5 ring-1 ring-line sm:p-7">
        {errors.form && <p className="rounded-control bg-danger-soft px-4 py-3 text-[14px] font-medium text-danger">{errors.form}</p>}

        <Field label="Title" error={errors.title}>
          {(ids) => <Input {...ids} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="A clear, specific headline" />}
        </Field>

        <Field label="URL slug" hint={`/blog/${finalSlug || 'your-post'}`} error={errors.slug}>
          {(ids) => (
            <Input
              {...ids}
              value={finalSlug}
              onChange={(e) => {
                setSlug(e.target.value.toLowerCase().replace(/\s+/g, '-'))
                setSlugTouched(true)
              }}
              placeholder="your-post"
            />
          )}
        </Field>

        <div>
          <label htmlFor="post-dek" className="mb-1.5 block text-[14px] font-semibold text-ink">
            Summary
          </label>
          <textarea
            id="post-dek"
            value={dek}
            onChange={(e) => setDek(e.target.value)}
            placeholder="One or two sentences for cards, search and share cards."
            className="min-h-[84px] w-full rounded-control border border-line-strong bg-elevated px-4 py-3 text-[15.5px] leading-relaxed text-ink outline-none placeholder:text-faint focus:border-accent"
          />
          {errors.dek && <p className="mt-1.5 text-[13.5px] font-medium text-danger">{errors.dek}</p>}
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Category">
            {(ids) => (
              <Select {...ids} value={category} onChange={(e) => setCategory(e.target.value as CategoryId)}>
                {CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Author">
            {(ids) => (
              <Select {...ids} value={author} onChange={(e) => setAuthor(e.target.value)}>
                {AUTHORS.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Date" error={errors.date}>
            {(ids) => <Input {...ids} type="date" value={date} onChange={(e) => setDate(e.target.value)} />}
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Tags" hint="Comma separated. They become tag pages.">
            {(ids) => <Input {...ids} value={tags} onChange={(e) => setTags(e.target.value)} placeholder="Swimming, Faith, Books" />}
          </Field>
          <Field label="Cover">
            {(ids) => (
              <>
              <Select {...ids} value={cover} onChange={(e) => setCover(e.target.value)}>
                {cover.startsWith('src:') && (
                  <optgroup label="Uploaded">
                    <option value={cover}>Uploaded image</option>
                  </optgroup>
                )}
                {'src' in (editing?.cover ?? {}) && (
                  <optgroup label="Current">
                    <option value="keep">Keep the imported image</option>
                  </optgroup>
                )}
                <optgroup label="Photos">
                  {PHOTO_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Generated artwork">
                  {ART_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </optgroup>
              </Select>
              <div className="mt-2 flex items-center gap-3">
                <input ref={coverFile} type="file" accept="image/*" hidden onChange={(e) => addCover(e.target.files)} />
                <Button type="button" size="sm" variant="secondary" loading={uploading === 'cover'} onClick={() => coverFile.current?.click()}>
                  <Upload className="size-3.5" /> Upload cover
                </Button>
                {cover.startsWith('src:') && <img src={cover.slice(4)} alt="" className="h-10 w-14 rounded-[6px] object-cover ring-1 ring-line" />}
              </div>
              </>
            )}
          </Field>
        </div>

        <div>
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="post-body" className="block text-[14px] font-semibold text-ink">
              Body
            </label>
            <input ref={bodyFiles} type="file" accept="image/*" multiple hidden onChange={(e) => addImages(e.target.files)} />
            <Button type="button" size="sm" variant="secondary" loading={uploading === 'body'} onClick={() => bodyFiles.current?.click()}>
              <ImagePlus className="size-3.5" /> Add image
            </Button>
          </div>
          <BodyInput
            id="post-body"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={'Start with a paragraph.\n\n## A heading\n\n> A quote\n\n- A list item\n- Another list item'}
            spellCheck
          />
          <p className="mt-1.5 text-[13.5px] text-muted">
            Blank line = new paragraph. Use <code className="font-mono">##</code> for a heading, <code className="font-mono">&gt;</code> for a quote and{' '}
            <code className="font-mono">-</code> for list items. <code className="font-mono">**bold**</code>, <code className="font-mono">*italic*</code>, backticks and links
            work too. <span className="font-semibold text-ink-2">Add image</span> puts the image at the end of the body as{' '}
            <code className="font-mono">![description](image URL)</code>.
          </p>
          {errors.body && <p className="mt-1.5 text-[13.5px] font-medium text-danger">{errors.body}</p>}
        </div>
      </div>
    </form>
  )
}

// ---------------------------------------------------------------------------
// Account: every signed-in admin can change their own email and password.
// ---------------------------------------------------------------------------
function AccountPanel({ me, onSaved }: { me: PublicAdmin; onSaved: (admin: PublicAdmin) => void }) {
  const { toast } = useUi()
  const [username, setUsername] = useState(me.username)
  const [email, setEmail] = useState(me.email)
  const [profileBusy, setProfileBusy] = useState(false)
  const [profileError, setProfileError] = useState('')
  const [pw, setPw] = useState('')
  const [confirm, setConfirm] = useState('')
  const [pwBusy, setPwBusy] = useState(false)
  const [pwError, setPwError] = useState('')
  const dirty = username.trim() !== me.username || email.trim().toLowerCase() !== me.email

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault()
    setProfileBusy(true)
    setProfileError('')
    try {
      const r = await api.updateAdmin(me.id, { username: username.trim(), email: email.trim().toLowerCase() })
      onSaved(r.admin)
      toast('Account saved')
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Could not save the account.')
    } finally {
      setProfileBusy(false)
    }
  }

  const savePassword = async (e: FormEvent) => {
    e.preventDefault()
    if (pw !== confirm) {
      setPwError('The two passwords do not match.')
      return
    }
    setPwBusy(true)
    setPwError('')
    try {
      const r = await api.updateAdmin(me.id, { password: pw })
      onSaved(r.admin)
      setPw('')
      setConfirm('')
      toast('Password changed')
    } catch (err) {
      setPwError(err instanceof Error ? err.message : 'Could not change the password.')
    } finally {
      setPwBusy(false)
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <form onSubmit={saveProfile} className="rounded-media bg-elevated p-5 ring-1 ring-line">
        <h2 className="text-[20px] font-semibold tracking-[-0.01em]">Your profile</h2>
        <p className="mt-1 text-[14px] leading-relaxed text-muted">The name and email you sign in with. Only you and the owner can see them.</p>
        <div className="mt-4">
          <Field label="Username">
            {(ids) => (
              <Input
                {...ids}
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value)
                  setProfileError('')
                }}
                placeholder="Your name"
              />
            )}
          </Field>
        </div>
        <div className="mt-3">
          <Field label="Email" hint="You need an email to sign in.">
            {(ids) => (
              <Input
                {...ids}
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value)
                  setProfileError('')
                }}
                placeholder="name@example.com"
              />
            )}
          </Field>
        </div>
        {profileError && <p className="mt-3 text-[13.5px] font-medium text-danger">{profileError}</p>}
        <Button type="submit" className="mt-4" loading={profileBusy} disabled={!dirty}>
          Save profile
        </Button>
      </form>

      <form onSubmit={savePassword} className="rounded-media bg-elevated p-5 ring-1 ring-line">
        <h2 className="text-[20px] font-semibold tracking-[-0.01em]">Your password</h2>
        <p className="mt-1 text-[14px] leading-relaxed text-muted">Use at least 8 characters. Your other signed-in devices sign out. This one stays signed in.</p>
        <div className="mt-4">
          <Field label="New password">
            {(ids) => (
              <Input
                {...ids}
                type="password"
                autoComplete="new-password"
                value={pw}
                onChange={(e) => {
                  setPw(e.target.value)
                  setPwError('')
                }}
                placeholder="At least 8 characters"
              />
            )}
          </Field>
        </div>
        <div className="mt-3">
          <Field label="Confirm new password">
            {(ids) => (
              <Input
                {...ids}
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => {
                  setConfirm(e.target.value)
                  setPwError('')
                }}
                placeholder="Type it again"
              />
            )}
          </Field>
        </div>
        {pwError && <p className="mt-3 text-[13.5px] font-medium text-danger">{pwError}</p>}
        <Button type="submit" className="mt-4" loading={pwBusy} disabled={pw.length < 8 || !confirm}>
          Change password
        </Button>
      </form>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Team (owner only)
// ---------------------------------------------------------------------------
function TeamPanel({ me }: { me: PublicAdmin }) {
  const [admins, setAdmins] = useState<PublicAdmin[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api
      .team()
      .then((r) => setAdmins(r.admins))
      .catch((err) => setError(err instanceof Error ? err.message : 'Could not load the team.'))
  }, [])

  const active = admins?.filter((a) => a.active).length ?? 0

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-[560px] text-[15px] leading-relaxed text-muted">
          Five admin slots. Only the owner can see and edit this list. Each active account can publish and edit posts. Add the other four emails when you are ready.
        </p>
        <Badge tone="accent">{active} of 5 active</Badge>
      </div>
      {error && <p className="mt-4 rounded-control bg-danger-soft px-4 py-3 text-[14px] font-medium text-danger">{error}</p>}
      {!admins ? (
        <div className="mt-6 flex items-center gap-2 text-[14px] text-muted">
          <Loader2 className="size-4 animate-spin" /> Loading the team…
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {admins.map((a) => (
            <TeamRow key={a.id} account={a} me={me} onChange={setAdmins} />
          ))}
        </ul>
      )}
      <p className="mt-4 text-[13px] leading-relaxed text-muted">Accounts are saved in the site database. There is no password reset email. The owner sets a new password here.</p>
    </div>
  )
}

function TeamRow({ account, me, onChange }: { account: PublicAdmin; me: PublicAdmin; onChange: (admins: PublicAdmin[]) => void }) {
  const { toast } = useUi()
  const [username, setUsername] = useState(account.username)
  const [email, setEmail] = useState(account.email)
  const [error, setError] = useState('')
  const [pwOpen, setPwOpen] = useState(false)
  const [pw, setPw] = useState('')
  const [busy, setBusy] = useState(false)
  const isMe = account.id === me.id
  const dirty = username.trim() !== account.username || email.trim().toLowerCase() !== account.email

  const saveProfile = async () => {
    setBusy(true)
    setError('')
    try {
      const r = await api.updateAdmin(account.id, { username: username.trim(), email: email.trim().toLowerCase() })
      if (r.admins) onChange(r.admins)
      toast('Account saved')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the account.')
    } finally {
      setBusy(false)
    }
  }

  const savePassword = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const r = await api.updateAdmin(account.id, { password: pw })
      if (r.admins) onChange(r.admins)
      setPw('')
      setPwOpen(false)
      toast('Password saved')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the password.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <li className="rounded-media bg-elevated p-4 ring-1 ring-line sm:p-5">
      <div className="flex flex-wrap items-start gap-4">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-accent-soft text-[16px] font-bold text-accent">{account.username.slice(0, 1)}</span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[16px] font-semibold text-ink">{account.username}</span>
            <Badge tone={account.role === 'owner' ? 'brand' : 'neutral'}>{account.role === 'owner' ? 'Owner' : 'Admin'}</Badge>
            <Badge tone={account.active ? 'tip' : 'warn'}>{account.active ? 'Active' : 'Pending'}</Badge>
            {isMe && <span className="text-[12.5px] font-semibold text-accent">You</span>}
          </div>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
            <Input
              aria-label={`Username for ${account.username}`}
              placeholder="Username"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value)
                setError('')
              }}
              className="h-10 max-w-[180px] text-[14px]"
            />
            <Input
              type="email"
              aria-label={`Email for ${account.username}`}
              placeholder="name@example.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                setError('')
              }}
              className="h-10 text-[14px]"
            />
            <Button size="sm" variant="secondary" className="h-10 shrink-0" loading={busy && dirty} onClick={saveProfile} disabled={!dirty}>
              Save
            </Button>
            <Button size="sm" variant="secondary" className="h-10 shrink-0" onClick={() => setPwOpen((v) => !v)}>
              {account.active ? 'New password' : 'Set password'}
            </Button>
          </div>
          {pwOpen && (
            <form onSubmit={savePassword} className="mt-2 flex flex-col gap-2 sm:flex-row">
              <Input
                type="password"
                autoComplete="new-password"
                aria-label={`New password for ${account.username}`}
                placeholder="At least 8 characters"
                value={pw}
                onChange={(e) => setPw(e.target.value)}
                className="h-10 text-[14px]"
              />
              <Button type="submit" size="sm" className="h-10 shrink-0" loading={busy && !!pw}>
                Save password
              </Button>
            </form>
          )}
          {error && <p className="mt-2 text-[13.5px] font-medium text-danger">{error}</p>}
          {!account.email && <p className="mt-2 text-[13px] text-muted">No email yet. This account cannot sign in.</p>}
          {account.email && !account.active && <p className="mt-2 text-[13px] text-muted">No password yet. Set one to activate this account.</p>}
          {isMe && account.role === 'owner' && <p className="mt-2 text-[13px] text-muted">Owner account. You can change this email.</p>}
        </div>
      </div>
    </li>
  )
}
