"use client"

import { EllipsisIcon, ImagePlusIcon, MessageCircleIcon, Trash2Icon, XIcon } from "lucide-react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { useRef, useState, useTransition } from "react"
import { toast } from "sonner"

import { addPostComment, createPost, deletePost } from "@/app/actions"
import { ActivityRow } from "@/components/activity-row"
import { UserAvatar } from "@/components/bits"
import { ImageGallery } from "@/components/image-gallery"
import { spring } from "@/components/motion-bits"
import { Button } from "@/components/ui/button"
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from "@/components/ui/carousel"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { buildFeed } from "@/lib/feed"
import { shrink, uploadTo } from "@/lib/image"
import type { listPosts, recentActivity } from "@/lib/queries"
import { ago } from "@/lib/time"
import { attachmentSrc } from "@/lib/utils"

type Post = Awaited<ReturnType<typeof listPosts>>[number]
type Update = Awaited<ReturnType<typeof recentActivity>>[number]
type Me = { id: string; name: string; image?: string | null }

const MAX_IMAGES = 10

export function ProjectFeed({
  projectId,
  posts,
  updates,
  me,
  canModerate,
  now,
}: {
  projectId: string
  posts: Post[]
  updates: Update[]
  me: Me
  canModerate: boolean
  now: Date
}) {
  const reduce = useReducedMotion()
  const feed = buildFeed(posts, updates)

  return (
    <div className="rounded-sheet bg-card shadow-sm">
      <Composer projectId={projectId} me={me} />
      {feed.length === 0 ? (
        <p className="m-4 rounded-card bg-muted/60 px-5 py-6 text-sm text-muted-foreground">
          Nothing here yet. Write the first post to say what is going on.
        </p>
      ) : (
        <ul className="relative divide-y border-t">
          <AnimatePresence initial={false} mode="popLayout">
            {feed.map((f) => (
              <motion.li
                key={f.item.id}
                layout={reduce ? false : "position"}
                initial={{ opacity: 0, y: reduce ? 0 : 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: reduce ? 1 : 0.97, transition: { duration: 0.2 } }}
                transition={spring}
              >
                {f.type === "post" ? (
                  <PostCard post={f.item} me={me} canDelete={canModerate || f.item.authorId === me.id} now={now} />
                ) : (
                  <ul className="px-4 py-3 sm:pr-6 sm:pl-12">
                    <ActivityRow a={f.item} now={now} />
                  </ul>
                )}
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
    </div>
  )
}

function Composer({ projectId, me }: { projectId: string; me: Me }) {
  const [body, setBody] = useState("")
  const [images, setImages] = useState<{ file: File; url: string }[]>([])
  const [pending, start] = useTransition()
  const picker = useRef<HTMLInputElement>(null)
  const empty = !body.trim() && !images.length

  function add(files: Iterable<File>) {
    const picked = [...files].filter((f) => f.type.startsWith("image/"))
    if (images.length + picked.length > MAX_IMAGES) toast.error(`Up to ${MAX_IMAGES} images per post.`)
    const next = picked.slice(0, MAX_IMAGES - images.length).map((file) => ({ file, url: URL.createObjectURL(file) }))
    setImages((all) => [...all, ...next])
  }

  function remove(url: string) {
    URL.revokeObjectURL(url)
    setImages((all) => all.filter((i) => i.url !== url))
  }

  function submit() {
    if (empty || pending) return
    start(async () => {
      const srcs = await Promise.all(images.map(async (i) => uploadTo(await shrink(i.file))))
      // uploadTo already said what went wrong; keep the draft so nothing is lost.
      if (srcs.some((s) => !s)) return
      const res = await createPost(projectId, { body, imageIds: srcs.map((s) => s!.split("/").pop()!) })
      if (res.error) {
        toast.error(res.error)
        return
      }
      images.forEach((i) => URL.revokeObjectURL(i.url))
      setImages([])
      setBody("")
    })
  }

  return (
    <form
      className="flex gap-3 p-4 sm:px-6"
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      <UserAvatar user={me} className="size-9" />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <Textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit()
          }}
          onPaste={(e) => {
            if (!e.clipboardData.files.length) return
            e.preventDefault()
            add(e.clipboardData.files)
          }}
          aria-label="Write a post"
          placeholder="What's new?"
          maxLength={5000}
          className="min-h-9 resize-none"
        />
        {images.length > 0 && (
          <ul className="flex gap-2 overflow-x-auto p-1">
            {images.map((i, n) => (
              <li key={i.url} className="relative shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element -- a local preview of a file not uploaded yet */}
                <img src={i.url} alt="" className="size-20 rounded-row bg-muted object-cover" />
                <Button
                  variant="secondary"
                  size="icon-xs"
                  aria-label={`Remove image ${n + 1}`}
                  className="absolute top-1 right-1 rounded-full"
                  onClick={() => remove(i.url)}
                  disabled={pending}
                >
                  <XIcon />
                </Button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex items-center justify-between">
          <input
            ref={picker}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={(e) => {
              add(e.target.files ?? [])
              e.target.value = ""
            }}
          />
          <Button variant="ghost" size="icon" aria-label="Add images" className="-ml-2 rounded-full" onClick={() => picker.current?.click()}>
            <ImagePlusIcon />
          </Button>
          <Button type="submit" className="rounded-full px-5" disabled={empty || pending}>
            {pending && <Spinner data-icon="inline-start" />}
            {pending ? "Posting…" : "Post"}
          </Button>
        </div>
      </div>
    </form>
  )
}

function PostCard({ post, me, canDelete, now }: { post: Post; me: Me; canDelete: boolean; now: Date }) {
  const author = post.author ?? "Someone"
  const srcs = post.imageIds.map(attachmentSrc)
  const [, start] = useTransition()

  function destroy() {
    if (!confirm("Delete this post and its comments?")) return
    start(async () => {
      const res = await deletePost(post.id)
      if (res.error) toast.error(res.error)
    })
  }

  return (
    <article className="flex gap-3 p-4 sm:px-6">
      <UserAvatar user={{ name: author, image: post.authorImage }} className="size-9" />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <header className="flex min-h-7 items-center gap-2 text-sm">
          <span className="truncate font-medium">{author}</span>
          <time dateTime={post.createdAt.toISOString()} className="shrink-0 text-muted-foreground">
            {ago(post.createdAt, now)}
          </time>
          {canDelete && (
            <DropdownMenu>
              <DropdownMenuTrigger
                render={<Button variant="ghost" size="icon-sm" aria-label="Post options" className="ml-auto rounded-full" />}
              >
                <EllipsisIcon />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem variant="destructive" onClick={destroy}>
                  <Trash2Icon />
                  Delete post
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </header>
        {post.body && <p className="text-sm leading-relaxed break-words whitespace-pre-wrap">{post.body}</p>}
        {srcs.length > 0 && <Strip srcs={srcs} />}
        <Comments post={post} me={me} now={now} />
      </div>
    </article>
  )
}

// One image shows whole; several sit in a strip you swipe (or drag, or arrow) sideways. Tiles have a fixed size
// so nothing jumps while they load. ImageGallery opens the one you click, large.
function Strip({ srcs }: { srcs: string[] }) {
  const tile = (src: string, n: number, className: string) => (
    <button
      type="button"
      data-zoom
      aria-label={`Open image ${n + 1} of ${srcs.length}`}
      className="block w-full cursor-zoom-in overflow-hidden rounded-panel bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- private, cookie-guarded image; next/image can't fetch it */}
      <img src={src} alt="" loading="lazy" className={className} />
    </button>
  )

  return (
    <ImageGallery>
      {srcs.length === 1 ? (
        tile(srcs[0], 0, "h-72 w-full object-contain sm:h-96")
      ) : (
        <Carousel opts={{ align: "start", dragFree: true, containScroll: "trimSnaps" }} aria-label="Post images">
          <CarouselContent className="-ml-2">
            {srcs.map((src, n) => (
              <CarouselItem key={src} className="basis-3/4 pl-2 sm:basis-3/5">
                {tile(src, n, "h-72 w-full object-cover")}
              </CarouselItem>
            ))}
          </CarouselContent>
          <CarouselPrevious className="left-2 disabled:hidden max-sm:hidden" />
          <CarouselNext className="right-2 disabled:hidden max-sm:hidden" />
        </Carousel>
      )}
    </ImageGallery>
  )
}

function Comments({ post, me, now }: { post: Post; me: Me; now: Date }) {
  const [text, setText] = useState("")
  const [pending, start] = useTransition()
  const count = post.comments.length

  function send(e: React.FormEvent) {
    e.preventDefault()
    if (!text.trim() || pending) return
    start(async () => {
      const res = await addPostComment(post.id, text)
      if (res.error) toast.error(res.error)
      else setText("")
    })
  }

  return (
    <Collapsible>
      <CollapsibleTrigger
        render={<Button variant="ghost" size="sm" className="-ml-2.5 rounded-full text-muted-foreground" />}
      >
        <MessageCircleIcon data-icon="inline-start" />
        <span className="tabular">{count ? `${count} ${count === 1 ? "comment" : "comments"}` : "Comment"}</span>
      </CollapsibleTrigger>
      <CollapsibleContent className="h-(--collapsible-panel-height) overflow-hidden transition-[height,opacity] duration-200 ease-out-expo data-ending-style:h-0 data-ending-style:opacity-0 data-starting-style:h-0 data-starting-style:opacity-0 motion-reduce:transition-none">
        <div className="flex flex-col gap-3 pt-2 pr-1 pb-1 pl-1">
          {count > 0 && (
            <ul className="flex flex-col gap-2">
              {post.comments.map((c) => (
                <li key={c.id} className="flex gap-2">
                  <UserAvatar user={{ name: c.author ?? "Someone", image: c.authorImage }} />
                  <div className="min-w-0 flex-1 rounded-row bg-muted/60 px-3 py-2 text-sm">
                    <p>
                      <span className="font-medium">{c.author ?? "Someone"}</span>{" "}
                      <span className="text-xs text-muted-foreground">{ago(c.createdAt, now)}</span>
                    </p>
                    <p className="break-words whitespace-pre-wrap">{c.body}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <form onSubmit={send} className="flex items-center gap-2">
            <UserAvatar user={me} />
            <Input
              value={text}
              onChange={(e) => setText(e.target.value)}
              aria-label="Write a comment"
              placeholder="Write a comment"
              maxLength={5000}
              className="rounded-full"
            />
            <Button type="submit" variant="secondary" className="rounded-full" disabled={!text.trim() || pending}>
              {pending ? <Spinner /> : "Reply"}
            </Button>
          </form>
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}
