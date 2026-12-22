"use client"

import { MessageCircleIcon, SparklesIcon, Trash2Icon } from "lucide-react"
import { useState, useTransition } from "react"
import { toast } from "sonner"

import { addPostComment, createPost, deletePost } from "@/app/actions"
import { UserAvatar } from "@/components/bits"
import { DataEmpty, DataFrame, PageHead } from "@/components/data-table"
import { Composer, FeedList, type Me, Post, Strip } from "@/components/feed"
import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import type { listPosts } from "@/lib/queries"
import { ago } from "@/lib/time"
import { attachmentSrc } from "@/lib/utils"

type PostRow = Awaited<ReturnType<typeof listPosts>>[number]

export function ProjectFeed({
  projectId,
  posts,
  me,
  canModerate,
  now,
}: {
  projectId: string
  posts: PostRow[]
  me: Me
  canModerate: boolean
  now: Date
}) {
  return (
    <div className="flex flex-col gap-6">
      <PageHead tone="success" icon={<SparklesIcon />} title="Highlights" description="What's new in this project, posted by the team." />
      <DataFrame id="highlights" title="Posts">
        <Composer
          me={me}
          label="Write a post"
          placeholder="What's new?"
          send="Post"
          sending="Posting…"
          maxLength={5000}
          onSend={(body, srcs) => createPost(projectId, { body, imageIds: srcs.map((s) => s.split("/").pop()!) })}
        />
        {posts.length === 0 ? (
          <DataEmpty icon={<SparklesIcon />} title="No posts yet" description="Write the first one above to share what the project is up to." />
        ) : (
          <FeedList items={posts}>
            {(p) => <PostCard post={p} me={me} canDelete={canModerate || p.authorId === me.id} now={now} />}
          </FeedList>
        )}
      </DataFrame>
    </div>
  )
}

function PostCard({ post, me, canDelete, now }: { post: PostRow; me: Me; canDelete: boolean; now: Date }) {
  const author = post.author ?? "Someone"
  const [, start] = useTransition()

  function destroy() {
    if (!confirm("Delete this post and its comments?")) return
    start(async () => {
      const res = await deletePost(post.id)
      if (res.error) toast.error(res.error)
    })
  }

  return (
    <Post
      author={{ name: author, image: post.authorImage }}
      head={
        <>
          <span className="truncate font-medium">{author}</span>
          <time dateTime={post.createdAt.toISOString()} className="shrink-0 text-muted-foreground">
            {ago(post.createdAt, now)}
          </time>
        </>
      }
      menuLabel="Post options"
      menu={
        canDelete && (
          <DropdownMenuItem variant="destructive" onClick={destroy}>
            <Trash2Icon />
            Delete post
          </DropdownMenuItem>
        )
      }
    >
      {post.body && <p className="max-w-2xl leading-relaxed break-words whitespace-pre-wrap">{post.body}</p>}
      {post.imageIds.length > 0 && <Strip srcs={post.imageIds.map(attachmentSrc)} />}
      <Comments post={post} me={me} now={now} />
    </Post>
  )
}

function Comments({ post, me, now }: { post: PostRow; me: Me; now: Date }) {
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
