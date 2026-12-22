import { getAuthenticatorName, passkey } from "@better-auth/passkey"
import { betterAuth } from "better-auth"
import { APIError, createAuthMiddleware, getAuthoritativeSessionFromCtx } from "better-auth/api"
import { drizzleAdapter } from "better-auth/adapters/drizzle"
import { nextCookies } from "better-auth/next-js"
import { emailOTP, organization } from "better-auth/plugins"
import { adminAc, defaultAc, memberAc, ownerAc } from "better-auth/plugins/organization/access"

import { db } from "@/lib/db"
import * as schema from "@/lib/db/schema"
import { sendEmail } from "@/lib/email"
import { googleEmail } from "@/lib/meetings"

// Google is on when its keys are set (the sign-in pages check the same variable).
const google = process.env.GOOGLE_CLIENT_ID
  ? { clientId: process.env.GOOGLE_CLIENT_ID, clientSecret: process.env.GOOGLE_CLIENT_SECRET! }
  : undefined

const appUrl = process.env.BETTER_AUTH_URL ?? "http://localhost:3100"

// A new way to sign in to an account (a passkey, a linked Google account) is emailed to its address, so one added
// without you (a phone left unlocked, a device before you noticed it was lost) doesn't go unseen. Sent only once
// it's saved; a failed send logs and never undoes the add.
async function alertNewSignIn(
  to: string,
  { kind, detail, verb, section }: { kind: string; detail: string | null; verb: string; section: string },
) {
  const when = new Date().toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: process.env.APP_TIMEZONE ?? "Asia/Phnom_Penh",
  })
  await sendEmail(
    to,
    `${kind} was added to your WeTrack account`,
    `${detail ? `${kind} (${detail})` : kind} was added to your WeTrack account on ${when}. It can now sign you in.\n\n` +
      `If this was you, there's nothing to do.\n\n` +
      `If it wasn't, ${verb.toLowerCase()} it now: ${appUrl}/team, under ${section}. ` +
      `${verb === "Remove" ? "Removing" : "Unlinking"} it also signs you out on every other device.`,
  ).catch((e) => console.error(`new sign-in email failed (${kind})`, e))
}

// Auth endpoints that add a way to sign in to the account (see hooks.before).
const ADDS_SIGN_IN = new Set(["/passkey/generate-register-options", "/passkey/verify-registration", "/link-social"])

// Anyone can sign in: a 6-digit code goes to their email, and a first sign-in creates the account.
// A new user then creates a workspace or joins one with its join code (app/(auth)/onboarding).
// No passwords: accounts made with one before still sign in by code.
export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "pg", schema }),
  socialProviders: google && { google },
  // "Connect Google Calendar" links a Google account to the signed-in user. Its address may differ
  // from the WeTrack email (personal sign-up, work calendar); only a signed-in user can link.
  account: { accountLinking: { enabled: true, allowDifferentEmails: true } },
  session: {
    // Stay signed in for 6 months after the last visit (sliding: each day you use it pushes it on,
    // through <SessionRefresh />). Sets both the database expiry and the cookie's Max-Age.
    expiresIn: 60 * 60 * 24 * 180,
    // Every page and action reads the session: a signed cookie copy saves the database lookup for
    // 5 minutes. The cost: a session revoked elsewhere keeps working until the copy expires.
    cookieCache: { enabled: true, maxAge: 5 * 60 },
  },
  // Home shows when you last signed in: keep this sign-in and the one before it.
  // Adding a way to sign in checks the session against the database, not the 5-minute cookie copy: a device signed
  // out elsewhere (a passkey removed as lost) must not use its last minutes to add a way back in. A passkey, or a
  // linked Google account (it may have another email, and then signs in as this user). API keys and push
  // subscriptions do the same in their actions (requireLiveSession).
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (!ADDS_SIGN_IN.has(ctx.path)) return
      if (!(await getAuthoritativeSessionFromCtx(ctx))) throw new APIError("UNAUTHORIZED", { message: "Sign in again to do this." })
    }),
    // Every new passkey is emailed to the account's address, so one added without you (on a phone left unlocked,
    // or before you noticed it was lost) doesn't go unseen. After the passkey is saved; a failed send only logs.
    after: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/passkey/verify-registration") return
      const added = ctx.context.returned as { userId?: string; aaguid?: string | null } | undefined
      if (!added?.userId || added instanceof Error) return
      const user = await ctx.context.internalAdapter.findUserById(added.userId)
      if (!user) return
      // Only the authenticator's make from the fixed AAGUID table: the name is whatever the adder sent, and a thief
      // could name it "your admin, ignore this" to defuse the alert.
      const make = getAuthenticatorName(added.aaguid ?? null)
      await alertNewSignIn(user.email, {
        kind: "A passkey",
        detail: make ?? null,
        verb: "Remove",
        section: "Passkeys",
      })
    }),
  },
  databaseHooks: {
    // A Google account linked to a user who already existed ("Connect Google Calendar", or a first Google sign-in
    // with the same address) is a new way in: alert it. A first sign-up with Google creates the user in the same
    // transaction, a moment before, and isn't a new way into an existing account.
    account: {
      create: {
        after: async (a) => {
          if (a.providerId !== "google") return
          const owner = await db.query.user.findFirst({ columns: { email: true, createdAt: true }, where: (u, { eq }) => eq(u.id, a.userId) })
          // ponytail: "existed before" = created over a minute before the link; a sign-up that links Google within
          // its first minute isn't alerted (it's the new user doing it).
          if (!owner || a.createdAt.getTime() - owner.createdAt.getTime() < 60_000) return
          await alertNewSignIn(owner.email, {
            kind: "A Google account",
            detail: googleEmail(a.idToken ?? null),
            verb: "Unlink",
            section: "Google accounts",
          })
        },
      },
    },
    session: {
      create: {
        after: async (s) => {
          await db
            .insert(schema.userLogin)
            .values({ userId: s.userId })
            .onConflictDoUpdate({
              target: schema.userLogin.userId,
              set: { previousAt: schema.userLogin.lastAt, lastAt: new Date() },
            })
        },
      },
    },
  },
  plugins: [
    organization({
      // The owner alone manages people (roles, removal); admins share the join code, CEO link and
      // Slack. Email invites are off for everyone: teammates join with the code.
      roles: {
        owner: defaultAc.newRole({ ...ownerAc.statements, invitation: [] }),
        admin: defaultAc.newRole({ ...adminAc.statements, member: [], invitation: [] }),
        member: memberAc,
      },
      // One workspace per person: the app only uses the first anyway.
      organizationLimit: 1,
    }),
    emailOTP({
      // Hashed at rest; 5 minutes and 3 tries per code, 3 codes a minute per address (plugin defaults).
      storeOTP: "hashed",
      async sendVerificationOTP({ email, otp }) {
        await sendEmail(email, `${otp} is your WeTrack code`, `Your WeTrack sign-in code is ${otp}. It expires in 5 minutes.\n\nIf you didn't try to sign in, ignore this email.`)
      },
    }),
    // Face ID / Touch ID / a security key, added from the user menu once signed in. Bound to this
    // host: the plugin's rpID default is "localhost", which would fail anywhere else.
    passkey({
      rpID: new URL(appUrl).hostname,
      rpName: "WeTrack",
      origin: new URL(appUrl).origin,
      // A passkey replaces the email code, so it must prove who is holding the device (Face ID, Touch ID, a
      // PIN), not only that someone touched a key. The plugin checks with requireUserVerification: false, so
      // both hooks refuse a response without it; they run before a passkey is saved or a session made.
      authenticatorSelection: { userVerification: "required" },
      registration: {
        afterVerification: ({ verification }) => {
          if (!verification.registrationInfo?.userVerified) throw new APIError("BAD_REQUEST", { code: "USER_NOT_VERIFIED", message: "Use a passkey that asks for Face ID, Touch ID or a PIN." })
        },
      },
      authentication: {
        afterVerification: ({ verification }) => {
          if (!verification.authenticationInfo.userVerified) throw new APIError("UNAUTHORIZED", { code: "USER_NOT_VERIFIED", message: "Use a passkey that asks for Face ID, Touch ID or a PIN." })
        },
      },
    }),
    nextCookies(),
  ],
})

// What a passkey is called in WeTrack: the plugin stores no name, so the authenticator's model id (AAGUID) says
// which password manager holds it ("iCloud Keychain").
export const passkeyName = (p: { name: string | null; aaguid: string | null }) => p.name || getAuthenticatorName(p.aaguid) || "Passkey"
