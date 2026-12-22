"use client"

import type { Editor } from "@tiptap/react"
import {
  ChevronRightIcon,
  CircleCheckIcon,
  CircleDashedIcon,
  ClockIcon,
  ImageOffIcon,
  ImagePlusIcon,
  ImageUpIcon,
  ListChecksIcon,
  MessageSquareMoreIcon,
  PenLineIcon,
  RotateCcwIcon,
  Trash2Icon,
  UserIcon,
} from "lucide-react"
import dynamic from "next/dynamic"
import Link from "next/link"
import { useParams, useRouter, useSearchParams } from "next/navigation"
import { useEffect, useOptimistic, useRef, useState, useTransition } from "react"
import { toast } from "sonner"

import {
  createFeedback,
  deleteFeedback,
  setFeedbackImage,
  setFeedbackResolved,
  updateFeedback,
} from "@/app/actions"
import { Crumbs, ProjectDot, UserAvatar } from "@/components/bits"
import { DataEmpty, DataFrame, DataPagination, FilterTabs, PageHead, setSearchParams, TabCount, Toolbar, ToolbarEnd, useClampPage } from "@/components/data-table"
import {
  EditorSheet,
  FocusLayout,
  PanelToggle,
  SideAction,
  SideProp,
  SideSection,
  Tuned,
} from "@/components/editor-tools"
import { Composer, FeedList, type Me, Post, Strip } from "@/components/feed"
import { ImageGallery } from "@/components/image-gallery"
import { Pick } from "@/components/pick"
import { Button } from "@/components/ui/button"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { feedbackKey, type FeedbackWho, PAGE_SIZE, readFeedbackParams } from "@/lib/paging"
import { imageForm, shrink, uploadTo } from "@/lib/image"
import { type ListPage, useServerList } from "@/lib/use-server-list"
import { plainText, splitImages } from "@/lib/markdown"
import { attachmentSrc, cn } from "@/lib/utils"
import { feedbackHref, taskHref } from "@/lib/routes"

// Tiptap loads after the page; until then read-only notes show as written. `loading` also
// gives it its own Suspense boundary: without one, the first editor on a page hides everything up to the nearest one.
const RichText = dynamic(() => import("@/components/rich-text").then((m) => m.RichText), { loading: () => <div className="h-6" /> })

type Person = { id: string; name: string; image: string | null }
export type FeedbackItem = {
  id: string
  projectId: string | null
  body: string | null
  imageId: string | null
  resolved: boolean
  when: string
  task: { id: string; title: string; color: string; project: string } | null
  author: Person | null
  recipient: Person | null
  canDelete: boolean
}
export type FeedbackTask = {
  id: string
  title: string
  color: string
  assigneeId: string | null
}

const NO_TASK = "none"
const EMPTY: Record<FeedbackWho, { title: string; description: string }> = {
  mine: { title: "Nothing to fix", description: "Feedback on your work in this project shows up here." },
  given: { title: "No open feedback from you", description: "Write what should change above, and paste a screenshot where it helps." },
  all: { title: "No open feedback", description: "Write what should change above, and paste a screenshot where it helps." },
}
const FIXED_EMPTY = { title: "Nothing fixed yet", description: "Feedback you mark as fixed moves here." }
const FRAME = "feedback-feed"

// One project's feedback as a feed, laid out like Highlights: a composer, then the points as posts. For me / From me /
// Everyone and Open / Fixed live in the URL (?who=, ?fixed=1, ?page=), changed through the History API like the Tasks
// filters; useServerList fetches the rows.
export function FeedbackBoard({
  initial,
  fallback,
  me,
  tasks,
  people,
}: {
  initial: ListPage<FeedbackItem> & { open: Record<FeedbackWho, number> }
  fallback: FeedbackWho // the tab with no ?who=: "For me" when there's something to fix
  me: Me
  tasks: FeedbackTask[]
  people: Person[]
}) {
  const { projectId } = useParams<{ projectId: string }>()
  const params = { ...readFeedbackParams(useSearchParams(), fallback), projectId }
  const { who, fixed, page } = params
  const { key, rows, total, open, pending } = useServerList(initial, feedbackKey(params), "/api/feedback")
  useClampPage(page, total, rows.length, pending)
  const [optimistic, setResolved] = useOptimistic(rows, (state, { id, resolved }: { id: string; resolved: boolean }) =>
    state.map((i) => (i.id === id ? { ...i, resolved } : i))
  )
  const [, start] = useTransition()

  // Pin the first tab into the URL, so the feed stays on it when a fix changes what the default would be.
  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has("who")) setSearchParams({ who: fallback, page: null }, { replace: true })
  }, [fallback])

  // Feedback marked fixed leaves the Open list at once; the server's next page agrees. While another filter's rows
  // load, the old ones stay as they were.
  const shown = pending ? optimistic : optimistic.filter((i) => i.resolved === fixed)

  function resolve(item: FeedbackItem, resolved: boolean) {
    start(async () => {
      setResolved({ id: item.id, resolved })
      const res = await setFeedbackResolved(item.id, resolved)
      if (res.error) toast.error(res.error)
      else if (resolved) toast.success("Marked as fixed", { action: { label: "Undo", onClick: () => resolve(item, false) } })
    })
  }

  function remove(item: FeedbackItem) {
    if (!confirm("Delete this feedback? This can't be undone.")) return
    start(async () => {
      const res = await deleteFeedback(item.id)
      if (res.error) toast.error(res.error)
      else toast.success("Feedback deleted")
    })
  }

  // What you just sent is on top: leave a tab or page that wouldn't show it.
  const sent = () => {
    if (who === "mine" || fixed || page > 1) setSearchParams({ who: who === "mine" ? "given" : who, fixed: null })
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHead
        tone="destructive"
        icon={<MessageSquareMoreIcon />}
        title="Feedback"
        description="Notes and screenshots on this project's work. Mark one as fixed once it's done."
      />
      <Toolbar>
        <FilterTabs
          label="Whose feedback"
          value={who}
          onChange={(w) => setSearchParams({ who: w })}
          items={[
            { value: "mine", label: <>For me <TabCount n={open.mine} /></> },
            { value: "given", label: <>From me <TabCount n={open.given} /></> },
            { value: "all", label: <>Everyone <TabCount n={open.all} /></> },
          ]}
        />
        <ToolbarEnd>
          <FilterTabs
            label="State"
            value={fixed ? "fixed" : "open"}
            onChange={(s) => setSearchParams({ fixed: s === "fixed" ? "1" : null })}
            items={[
              { value: "open", label: "Open" },
              { value: "fixed", label: "Fixed" },
            ]}
          />
        </ToolbarEnd>
      </Toolbar>
      <DataFrame
        id={FRAME}
        title={fixed ? "Fixed feedback" : "Open feedback"}
        total={total}
        footer={
          total > PAGE_SIZE && (
            <DataPagination frameId={FRAME} page={page} total={total} onPage={(p) => setSearchParams({ page: p > 1 ? String(p) : null })} />
          )
        }
      >
        <FeedbackComposer me={me} tasks={tasks} people={people} onSent={sent} />
        {/* Only the posts dim while the next ones load, never the draft above them. */}
        <div aria-busy={pending} className={cn("transition-opacity duration-200", pending && "opacity-60")}>
          {shown.length ? (
            <FeedList key={key} items={shown}>
              {(p) => <Point item={p} meId={me.id} onResolve={resolve} onDelete={remove} />}
            </FeedList>
          ) : (
            <DataEmpty icon={<MessageSquareMoreIcon />} {...(fixed ? FIXED_EMPTY : EMPTY[who])} />
          )}
        </div>
      </DataFrame>
    </div>
  )
}

// Feedback written in place. A task sends it to whoever has that task; otherwise pick the person. Both stay picked
// after sending, since points usually come several at a time.
function FeedbackComposer({ me, tasks, people, onSent }: { me: Me; tasks: FeedbackTask[]; people: Person[]; onSent: () => void }) {
  const { projectId } = useParams<{ projectId: string }>()
  const [recipientId, setRecipientId] = useState("")
  const [taskId, setTaskId] = useState("")
  const task = tasks.find((t) => t.id === taskId)
  const forName = people.find((p) => p.id === (task ? task.assigneeId : recipientId))?.name.split(" ")[0]

  async function send(body: string, srcs: string[]) {
    const form = new FormData()
    form.set("projectId", projectId)
    if (task) form.set("taskId", task.id)
    else form.set("recipientId", recipientId)
    form.set("body", [body.trim(), ...srcs.map((s) => `![](${s})`)].filter(Boolean).join("\n\n"))
    const res = await createFeedback(form)
    if (!res.error) {
      toast.success(forName ? `Sent feedback to ${forName}` : "Feedback saved")
      onSent()
    }
    return res
  }

  return (
    <Composer
      me={me}
      label="Write feedback"
      placeholder="What should change?"
      send="Send"
      sending="Sending…"
      maxLength={19000} // the server keeps 20000, which leaves room for the images' links
      missing={task || recipientId ? undefined : "Pick who it's for, or a task."}
      onSend={send}
      fields={
        <>
          {task ? (
            <span className="px-2.5 text-sm text-muted-foreground">{forName ? `For ${forName}` : "Not assigned yet"}</span>
          ) : (
            <Pick
              aria-label="Who it's for"
              variant="ghost"
              className="ml-0 max-w-48"
              placeholder="Who is it for?"
              value={recipientId || null}
              onChange={setRecipientId}
              options={people.map((p) => ({ value: p.id, label: <PersonOption person={p} /> }))}
            />
          )}
          <Pick
            aria-label="Task"
            variant="ghost"
            className="ml-0 max-w-56"
            value={taskId || NO_TASK}
            onChange={(id) => setTaskId(id === NO_TASK ? "" : id)}
            options={taskOptions(tasks)}
          />
        </>
      }
    />
  )
}

function Point({
  item,
  meId,
  onResolve,
  onDelete,
}: {
  item: FeedbackItem
  meId: string
  onResolve: (item: FeedbackItem, resolved: boolean) => void
  onDelete: (item: FeedbackItem) => void
}) {
  const { projectId } = useParams<{ projectId: string }>()
  const href = feedbackHref(projectId, item.id)
  const { text, srcs } = splitImages(item.body ?? "")
  if (item.imageId) srcs.push(attachmentSrc(item.imageId))
  const long = text.length > 700 || text.split("\n").length > 14
  const name = (p: Person) => (p.id === meId ? "You" : p.name)

  return (
    <Post
      author={item.author ?? { name: "Former member", image: null }}
      menuLabel="Feedback options"
      head={
        <>
          <span className="truncate font-medium">{item.author ? name(item.author) : "Former member"}</span>
          {item.recipient && (
            <>
              <ChevronRightIcon aria-hidden className="-mx-1 size-3.5 shrink-0 text-muted-foreground" />
              <span className="sr-only">for</span>
              <span className="truncate font-medium">{name(item.recipient)}</span>
            </>
          )}
          <Link href={href} className="shrink-0 rounded-sm text-muted-foreground outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50">
            {item.when}
          </Link>
        </>
      }
      menu={
        <>
          <DropdownMenuItem render={<Link href={href} />}>
            <PenLineIcon />
            {item.canDelete ? "Edit feedback" : "Open feedback"}
          </DropdownMenuItem>
          {item.canDelete && (
            <DropdownMenuItem variant="destructive" onClick={() => onDelete(item)}>
              <Trash2Icon />
              Delete feedback
            </DropdownMenuItem>
          )}
        </>
      }
    >
      {text && (
        <div className={cn("max-w-2xl", long && "max-h-72 overflow-hidden mask-b-from-70%")}>
          <RichText key={text} editable={false} defaultValue={text} contentClassName="text-base leading-relaxed" />
        </div>
      )}
      {long && (
        <Link href={href} className="self-start rounded-sm text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50">
          Read more
        </Link>
      )}
      {srcs.length > 0 && <Strip srcs={srcs} />}
      <div className="-ml-2.5 flex min-w-0 items-center gap-1">
        <Button variant="ghost" size="sm" className="rounded-full text-muted-foreground" onClick={() => onResolve(item, !item.resolved)}>
          {item.resolved ? <RotateCcwIcon data-icon="inline-start" /> : <CircleCheckIcon data-icon="inline-start" />}
          {item.resolved ? "Reopen" : "Mark as fixed"}
        </Button>
        {item.task && (
          <Button
            variant="ghost"
            size="sm"
            nativeButton={false}
            render={<Link href={taskHref(projectId, item.task.id)} />}
            className="min-w-0 shrink rounded-full text-muted-foreground"
          >
            <ProjectDot color={item.task.color} />
            <span className="truncate">{item.task.title}</span>
          </Button>
        )}
      </div>
    </Post>
  )
}

const PersonOption = ({ person }: { person: Person }) => (
  <span className="flex min-w-0 items-center gap-2">
    <UserAvatar user={person} className="size-5 ring-0" />
    <span className="truncate">{person.name}</span>
  </span>
)

const taskOptions = (tasks: FeedbackTask[]) => [
  { value: NO_TASK, label: <span className="text-muted-foreground">No task</span> },
  ...tasks.map((t) => ({
    value: t.id,
    label: (
      <span className="flex min-w-0 items-center gap-2">
        <ProjectDot color={t.color} />
        <span className="truncate">{t.title}</span>
      </span>
    ),
  })),
]

// ---------- One feedback ----------

// A feedback's own page (/feedback/[id]): the note and full-size screenshot as one document, who and what it's about in
// the side panel, and the dark pill to mark it fixed (or reopen it).
export function FeedbackDetail({ item }: { item: FeedbackItem }) {
  const router = useRouter()
  const { projectId } = useParams<{ projectId: string }>()
  const [resolved, setResolved] = useOptimistic(item.resolved)
  const [pending, start] = useTransition()
  const title = item.body ? plainText(item.body).slice(0, 80) : "Screenshot"
  const firstName = (p: Person | null) => p?.name.split(" ")[0]

  function resolve(next: boolean) {
    start(async () => {
      setResolved(next)
      const res = await setFeedbackResolved(item.id, next)
      if (res.error) toast.error(res.error)
      else if (next) toast.success("Marked as fixed", { action: { label: "Undo", onClick: () => resolve(false) } })
    })
  }

  // Edit in place: saved when the editor loses focus, and only if the text changed.
  const saved = useRef(item.body?.trim() ?? "")
  function save(markdown: string) {
    const next = markdown.trim()
    if (next === saved.current) return
    start(async () => {
      const res = await updateFeedback(item.id, next)
      if (res.error) toast.error(res.error)
      else {
        saved.current = next
        toast.success("Feedback updated")
      }
    })
  }

  // Adds, replaces or (with null) removes the screenshot; the page shows the new one once it's saved.
  const picker = useRef<HTMLInputElement>(null)
  function setImage(file: File | null) {
    if (!file && !confirm("Remove the screenshot from this feedback?")) return
    start(async () => {
      const res = await setFeedbackImage(item.id, file ? imageForm("image", await shrink(file)) : new FormData())
      if (res.error) toast.error(res.error)
      else toast.success(file ? "Screenshot saved" : "Screenshot removed")
    })
  }

  function remove() {
    if (!confirm("Delete this feedback? This can't be undone.")) return
    start(async () => {
      const res = await deleteFeedback(item.id)
      if (res.error) return void toast.error(res.error)
      toast.success("Feedback deleted")
      router.replace(feedbackHref(projectId))
    })
  }

  return (
    <div data-focus className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-2">
        <Crumbs onBack={() => router.back()} trail={[{ href: feedbackHref(projectId), label: "Feedback" }]} current={title} />
        <div className="flex shrink-0 items-center gap-2">
          <PanelToggle />
          <Button
            type="button"
            variant={resolved ? "secondary" : "default"}
            onClick={() => resolve(!resolved)}
            disabled={pending}
            className="h-11 gap-2 rounded-full px-5 transition-[background-color,scale] active:scale-95"
          >
            {resolved ? <RotateCcwIcon className="size-4" /> : <CircleCheckIcon className="size-4" />}
            {resolved ? "Reopen" : "Mark as fixed"}
          </Button>
        </div>
      </div>

      <ImageGallery>
      <FocusLayout
        side={
          <>
            <SideSection label="Feedback">
              <SideProp icon={UserIcon} label="For">
                <Person person={item.recipient} fallback="Nobody yet" />
              </SideProp>
              <SideProp icon={PenLineIcon} label="From">
                <Person person={item.author} fallback="Former member" />
              </SideProp>
              <SideProp icon={ListChecksIcon} label="Task">
                {item.task ? (
                  <Link href={taskHref(projectId, item.task.id)} className="flex min-w-0 items-center gap-2 px-2.5 hover:underline">
                    <ProjectDot color={item.task.color} />
                    <span className="truncate">{item.task.title}</span>
                  </Link>
                ) : (
                  <span className="px-2.5 text-muted-foreground">No task</span>
                )}
              </SideProp>
              <SideProp icon={resolved ? CircleCheckIcon : CircleDashedIcon} label="Status">
                <span className={cn("px-2.5", !resolved && "text-muted-foreground")}>{resolved ? "Fixed" : "Open"}</span>
              </SideProp>
              <SideProp icon={ClockIcon} label="Given">
                <span className="px-2.5">{item.when}</span>
              </SideProp>
            </SideSection>
            {item.canDelete && (
              <SideSection label="Actions">
                <input
                  ref={picker}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="sr-only"
                  tabIndex={-1}
                  aria-hidden
                  onChange={(e) => {
                    const file = e.currentTarget.files?.[0]
                    e.currentTarget.value = ""
                    if (file) setImage(file)
                  }}
                />
                <SideAction icon={item.imageId ? ImageUpIcon : ImagePlusIcon} onClick={() => picker.current?.click()} disabled={pending}>
                  {item.imageId ? "Replace screenshot" : "Add screenshot"}
                </SideAction>
                {item.imageId && item.body && (
                  <SideAction icon={ImageOffIcon} onClick={() => setImage(null)} disabled={pending}>
                    Remove screenshot
                  </SideAction>
                )}
                <SideAction icon={Trash2Icon} onClick={remove} disabled={pending} destructive>
                  Delete feedback
                </SideAction>
              </SideSection>
            )}
          </>
        }
      >
        {/* The feedback as one document: who it's for in a quiet line, the note, then the screenshot at full size. */}
        <article className="flex flex-col rounded-tile bg-card px-5 py-6 shadow-sm sm:px-10 sm:py-9">
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            <span>
              {firstName(item.author) ?? "Someone"} for {item.recipient ? firstName(item.recipient) : "nobody yet"}
            </span>
            {item.task && (
              <span className="inline-flex min-w-0 items-center gap-1.5">
                <ProjectDot color={item.task.color} />
                <span className="truncate">{item.task.title}</span>
              </span>
            )}
            <span className={resolved ? "text-foreground" : undefined}>{resolved ? "Fixed" : "Open"}</span>
          </p>
          <div className="my-5 h-px bg-foreground/5" />
          {(item.body || item.canDelete) && (
            <Tuned>
              <RichText
                editable={item.canDelete}
                defaultValue={item.body}
                placeholder="Add details, or type / for headings, checklists and images…"
                aria-label="Feedback note"
                onBlur={save}
                onImage={uploadTo}
                contentClassName={cn("text-base", resolved && "text-muted-foreground")}
              />
            </Tuned>
          )}
          {item.imageId && (
            <button
              type="button"
              data-zoom
              aria-label="Open screenshot"
              className={cn(
                "block max-w-full cursor-zoom-in self-start overflow-hidden rounded-panel bg-muted ring-1 ring-foreground/5 transition-[scale] focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none active:scale-99",
                item.body && "mt-6"
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- private, cookie-guarded image; next/image can't fetch it */}
              <img src={attachmentSrc(item.imageId)} alt="Screenshot" className="max-h-72 w-auto object-contain" />
            </button>
          )}
        </article>
      </FocusLayout>
      </ImageGallery>
    </div>
  )
}

function Person({ person, fallback }: { person: Person | null; fallback: string }) {
  if (!person) return <span className="px-2.5 text-muted-foreground">{fallback}</span>
  return (
    <span className="flex min-w-0 items-center gap-2 px-2.5">
      <UserAvatar user={person} className="size-5 ring-0" />
      <span className="truncate">{person.name}</span>
    </span>
  )
}

// ---------- Composer ----------

// What you wrote stays if you leave the page before sending (until a reload); Send clears it. Only
// ever written in the browser, so the server's copy of this module stays empty.
const saved = { taskId: "", recipientId: "", draft: "" }

// The Give feedback page: pick who it's for (or a task, which picks its assignee), then write it.
export function GiveFeedback({
  tasks,
  people,
  taskId: linked,
}: {
  tasks: FeedbackTask[]
  people: Person[]
  /** From `?task=`, e.g. the task page's "Give feedback" button. */
  taskId?: string
}) {
  const router = useRouter()
  const { projectId } = useParams<{ projectId: string }>()
  const [taskId, setTaskId] = useState(linked ?? saved.taskId)
  const [recipientId, setRecipientId] = useState(saved.recipientId)
  const [empty, setEmpty] = useState(!saved.draft)
  const editor = useRef<Editor>(null)
  const [error, setError] = useState<string>()
  const [pending, start] = useTransition()
  const task = tasks.find((t) => t.id === taskId)
  // A task's feedback goes to its assignee; otherwise to whoever is picked.
  const forId = task ? task.assigneeId : recipientId
  const forName = people.find((p) => p.id === forId)?.name

  function ready(e: Editor) {
    editor.current = e
    const sync = () => {
      setEmpty(e.isEmpty)
      saved.draft = e.isEmpty ? "" : e.getMarkdown()
    }
    sync()
    e.on("update", sync)
  }

  function submit() {
    if (!editor.current) return
    const form = new FormData()
    if (task) form.set("taskId", task.id)
    else form.set("recipientId", recipientId)
    form.set("projectId", projectId)
    form.set("body", editor.current.getMarkdown())
    start(async () => {
      const res = await createFeedback(form)
      if (res.error) return setError(res.error)
      Object.assign(saved, { taskId: "", recipientId: "", draft: "" })
      toast.success(forName ? `Sent feedback to ${forName.split(" ")[0]}` : "Feedback saved")
      router.replace(feedbackHref(projectId))
    })
  }

  return (
    <form
      action={submit}
      onKeyDown={(e) => {
        if ((e.metaKey || e.ctrlKey) && e.key === "Enter")
          e.currentTarget.requestSubmit()
      }}
      data-focus
      className="flex flex-col gap-6"
    >
      <div className="flex items-center justify-between gap-2">
        <Crumbs
          onBack={() => router.back()}
          trail={[{ href: feedbackHref(projectId), label: "Feedback" }]}
          current="Give feedback"
        />
        <div className="flex shrink-0 items-center gap-2">
          <PanelToggle />
          <Button
            type="submit"
            className="h-11 rounded-full px-5 transition-[background-color,scale] active:scale-95"
            disabled={pending || (!task && !recipientId) || empty}
          >
            {pending ? "Sending…" : "Send feedback"}
          </Button>
        </div>
      </div>
      <ImageGallery>
      <FocusLayout
        title={<h1 className="sr-only">Give feedback</h1>}
        side={
          <SideSection label="Feedback">
            <SideProp icon={UserIcon} label="For">
              {task ? (
                <span className={cn("truncate px-2.5", !forName && "text-muted-foreground")}>
                  {forName ?? "Not assigned yet"}
                </span>
              ) : (
                <Pick
                  aria-label="For"
                  variant="ghost"
                  className="max-w-full *:data-[slot=select-value]:min-w-0"
                  placeholder="Pick someone"
                  value={recipientId || null}
                  onChange={(id) => {
                    setRecipientId(id)
                    saved.recipientId = id
                  }}
                  options={people.map((p) => ({ value: p.id, label: <PersonOption person={p} /> }))}
                />
              )}
            </SideProp>
            <SideProp icon={ListChecksIcon} label="Task">
              <Pick
                aria-label="Task"
                variant="ghost"
                className="max-w-full *:data-[slot=select-value]:min-w-0"
                value={taskId || NO_TASK}
                onChange={(id) => {
                  const next = id === NO_TASK ? "" : id
                  setTaskId(next)
                  saved.taskId = next
                }}
                options={taskOptions(tasks)}
              />
            </SideProp>
          </SideSection>
        }
      >
        <EditorSheet className="flex flex-col gap-4">
          <RichText
            autoFocus
            aria-label="Feedback"
            defaultValue={saved.draft}
            placeholder="What should change? Paste screenshots where they help."
            onImage={uploadTo}
            onReady={ready}
            contentClassName="min-h-[60dvh] text-base"
          />
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <ImagePlusIcon className="size-3.5 shrink-0" />
            Paste or drop screenshots, or type / for headings and lists. ⌘↵
            sends.
          </p>
        </EditorSheet>
        {error && (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        )}
      </FocusLayout>
      </ImageGallery>
    </form>
  )
}
