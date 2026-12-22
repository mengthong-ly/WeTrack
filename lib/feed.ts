// The project Overview feed: what people posted and what changed, as one list.
type Entry = { createdAt: Date }

export type FeedItem<P extends Entry, A extends Entry> = { type: "post"; item: P } | { type: "update"; item: A }

export function buildFeed<P extends Entry, A extends Entry>(posts: P[], updates: A[]): FeedItem<P, A>[] {
  // ponytail: every update is shown, so a busy day can bury the posts; filter or group `updates` here if it does.
  return [
    ...posts.map((item) => ({ type: "post" as const, item })),
    ...updates.map((item) => ({ type: "update" as const, item })),
  ].sort((a, b) => b.item.createdAt.getTime() - a.item.createdAt.getTime())
}
