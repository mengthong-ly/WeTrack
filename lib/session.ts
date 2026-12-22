import "server-only"

import { asc, eq } from "drizzle-orm"
import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { cache } from "react"

import { agentIdentity } from "@/lib/agent"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { member, organization } from "@/lib/db/schema"

// Read-only: a page render can't set cookies, so a refresh here would push the session's expiry in
// the database while the browser kept its old cookie, which then ran out (signed out 7 days after
// sign-in). <SessionRefresh /> refreshes through /api/auth/get-session, which can set the cookie.
export const getSession = cache(async () =>
  auth.api.getSession({ headers: await headers(), query: { disableRefresh: true } }),
)

// For actions that add or remove a way in (passkeys, API keys, push subscriptions): read from the database, not the
// 5-minute cookie copy, so a session already signed out from another device can't use its last minutes to add one.
export async function requireLiveSession() {
  const session = await auth.api.getSession({ headers: await headers(), query: { disableCookieCache: true, disableRefresh: true } })
  if (!session) redirect("/sign-in")
  return session
}

// The cookie path: signed in + member of a workspace.
// WeTrack is one workspace per team, so the user's first membership is the workspace.
const cachedMember = cache(async () => {
  const session = await getSession()
  if (!session) redirect("/sign-in")
  const [m] = await db
    .select({ orgId: member.organizationId, role: member.role, orgName: organization.name, orgLogo: organization.logo })
    .from(member)
    .innerJoin(organization, eq(organization.id, member.organizationId))
    .where(eq(member.userId, session.user.id))
    .orderBy(asc(member.createdAt))
    .limit(1)
  if (!m) redirect("/onboarding")
  return { user: session.user, ...m }
})

type Member = Awaited<ReturnType<typeof cachedMember>>

// Every page and server action goes through this. Inside asAgent() (lib/agent.ts) it is the API key's
// owner instead, read before React cache() so the agent path never touches it.
// The Promise<Member> annotation is the check that an AgentIdentity fits wherever a cookie member does.
export const requireMember = async (): Promise<Member> => agentIdentity() ?? cachedMember()
