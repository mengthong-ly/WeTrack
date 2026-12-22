"use client"

import { EllipsisIcon, ImagePlusIcon, XIcon } from "lucide-react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { useRef, useState, useTransition } from "react"
import { toast } from "sonner"

import { UserAvatar } from "@/components/bits"
import { ImageGallery } from "@/components/image-gallery"
import { spring } from "@/components/motion-bits"
import { Button } from "@/components/ui/button"
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from "@/components/ui/carousel"
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { shrink, uploadTo } from "@/lib/image"
import { cn } from "@/lib/utils"

// What Highlights and Feedback are both made of, laid out like Threads: a Composer, then Posts in a FeedList, on the
// data table page's template (components/data-table.tsx): both go in its DataFrame, where the rows would.

export type Me = { id: string; name: string; image?: string | null }

const MAX_IMAGES = 10

// The posts. A new one rises in, one that leaves (deleted, marked fixed) fades and the rest close up. Give it a new
// `key` for a different list (another filter or page), so that swaps at once instead of animating every row.
export function FeedList<T extends { id: string }>({ items, children }: { items: T[]; children: (item: T) => React.ReactNode }) {
  const reduce = useReducedMotion()
  return (
    <ul className="relative divide-y">
      <AnimatePresence initial={false} mode="popLayout">
        {items.map((item) => (
          <motion.li
            key={item.id}
            layout={reduce ? false : "position"}
            initial={{ opacity: 0, y: reduce ? 0 : 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: reduce ? 1 : 0.97, transition: { duration: 0.2 } }}
            transition={spring}
          >
            {children(item)}
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  )
}

// One post: the avatar, a line with who and when, then whatever it says. `menu` is the ⋯ menu's items.
export function Post({
  author,
  head,
  menu,
  menuLabel,
  children,
}: {
  author: { name: string; image: string | null }
  head: React.ReactNode
  menu?: React.ReactNode
  menuLabel: string
  children: React.ReactNode
}) {
  return (
    <article className="flex gap-3 p-4 sm:px-5">
      <UserAvatar user={author} className="size-9" />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <header className="flex min-h-7 items-center gap-2 text-sm">
          {head}
          {menu && (
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={menuLabel} className="ml-auto rounded-full" />}>
                <EllipsisIcon />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">{menu}</DropdownMenuContent>
            </DropdownMenu>
          )}
        </header>
        {children}
      </div>
    </article>
  )
}

// One image shows whole; several sit in a strip that runs to the card's edge and swipes (or drags, or arrows)
// sideways. Tiles have a fixed height so nothing jumps while they load. ImageGallery opens the one you click, large.
export function Strip({ srcs }: { srcs: string[] }) {
  const tile = (src: string, n: number, className: string) => (
    <button
      type="button"
      data-zoom
      aria-label={`Open image ${n + 1} of ${srcs.length}`}
      className={cn("block max-w-full cursor-zoom-in overflow-hidden rounded-panel bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring/50", srcs.length > 1 && "w-full")}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- private, cookie-guarded image; next/image can't fetch it */}
      <img src={src} alt="" loading="lazy" className={className} />
    </button>
  )

  return (
    <ImageGallery>
      {srcs.length === 1 ? (
        tile(srcs[0], 0, "h-72 w-auto max-w-full object-contain sm:h-96")
      ) : (
        <Carousel opts={{ align: "start", dragFree: true, containScroll: "trimSnaps" }} aria-label="Images" className="-mr-4 sm:-mr-5">
          <CarouselContent className="ml-0">
            {srcs.map((src, n) => (
              <CarouselItem key={src} className="basis-3/4 pr-2 pl-0 sm:basis-2/5 lg:basis-3/10">
                {tile(src, n, "h-72 w-full object-cover object-top")}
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

// Writing at the top of the feed: text, up to 10 images (picked or pasted), ⌘/Ctrl + Enter to send. The images are
// uploaded first, so `onSend` gets their srcs; it returns an error to show, and the draft stays until it went through.
export function Composer({
  me,
  label,
  placeholder,
  send,
  sending,
  maxLength,
  fields,
  missing,
  onSend,
}: {
  me: Me
  label: string
  placeholder: string
  send: string
  sending: string
  maxLength: number
  /** Pickers beside the image button, e.g. who feedback is for. */
  fields?: React.ReactNode
  /** What still has to be picked, said when you try to send (before anything uploads). */
  missing?: string
  onSend: (body: string, srcs: string[]) => Promise<{ error?: string }>
}) {
  const [body, setBody] = useState("")
  const [images, setImages] = useState<{ file: File; url: string }[]>([])
  const [pending, start] = useTransition()
  const picker = useRef<HTMLInputElement>(null)
  const empty = !body.trim() && !images.length

  function add(files: Iterable<File>) {
    const picked = [...files].filter((f) => f.type.startsWith("image/"))
    if (images.length + picked.length > MAX_IMAGES) toast.error(`Up to ${MAX_IMAGES} images at a time.`)
    const next = picked.slice(0, MAX_IMAGES - images.length).map((file) => ({ file, url: URL.createObjectURL(file) }))
    setImages((all) => [...all, ...next])
  }

  function remove(url: string) {
    URL.revokeObjectURL(url)
    setImages((all) => all.filter((i) => i.url !== url))
  }

  function submit() {
    if (empty || pending) return
    if (missing) return void toast.error(missing)
    start(async () => {
      const srcs = await Promise.all(images.map(async (i) => uploadTo(await shrink(i.file))))
      // uploadTo already said what went wrong; keep the draft so nothing is lost.
      if (srcs.some((s) => !s)) return
      const res = await onSend(body, srcs as string[])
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
      className="flex gap-3 border-b p-4 sm:px-5"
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
          aria-label={label}
          placeholder={placeholder}
          maxLength={maxLength}
          className="min-h-9 resize-none border-0 bg-transparent px-0 shadow-none inset-shadow-none focus-visible:ring-0 md:text-base dark:bg-transparent dark:inset-shadow-none"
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
        <div className="flex flex-wrap items-center gap-1">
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
          {fields}
          <Button type="submit" className="ml-auto rounded-full px-5" disabled={empty || pending}>
            {pending && <Spinner data-icon="inline-start" />}
            {pending ? sending : send}
          </Button>
        </div>
      </div>
    </form>
  )
}
