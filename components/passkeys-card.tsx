"use client"

import { KeyRoundIcon } from "lucide-react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { toast } from "sonner"

import { removePasskey } from "@/app/actions"
import { spring } from "@/components/motion-bits"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { PASSKEY_CANCELLED, authClient } from "@/lib/auth-client"

export type PasskeyRow = { id: string; name: string; added: string; synced: boolean }

// This browser's push subscription, so removing a way in keeps this device's notifications (lockOthersOut).
export const thisPushEndpoint = () =>
  navigator.serviceWorker
    ?.getRegistration()
    .then((reg) => reg?.pushManager.getSubscription())
    .then((sub) => sub?.endpoint)
    .catch(() => undefined)

// Face ID, Touch ID or a security key for this account; next time "Sign in with a passkey" skips the email code.
// Cancelling the browser's prompt says nothing. True when one was added. Also the user menu's "Add a passkey".
export async function addPasskey() {
  const res = await authClient.passkey.addPasskey()
  if (!res?.error) {
    toast.success("Passkey added")
    return true
  }
  const code = "code" in res.error ? res.error.code : undefined
  if (code && PASSKEY_CANCELLED.has(code)) return false
  toast.error(
    code === "ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED"
      ? "This device already has a passkey for WeTrack."
      : "Couldn't add a passkey. Try again.",
  )
  return false
}

// Your passkeys (Team page, every member): add one, or remove one you no longer trust. Removing also signs you
// out on every other device and stops their push (removePasskey), so a lost phone loses its session too.
export function PasskeysCard({ passkeys }: { passkeys: PasskeyRow[] }) {
  const router = useRouter()
  const reduce = useReducedMotion()
  const [adding, setAdding] = useState(false)
  // The row being removed stays set while the dialog animates out, so its title doesn't blank.
  const [target, setTarget] = useState<PasskeyRow>()
  const [confirming, setConfirming] = useState(false)
  const [removing, startRemove] = useTransition()

  const add = async () => {
    setAdding(true)
    if (await addPasskey()) router.refresh()
    setAdding(false)
  }

  const remove = () =>
    startRemove(async () => {
      if (!target) return
      const res = await removePasskey(target.id, await thisPushEndpoint())
      setConfirming(false)
      if (res.error) toast.error(res.error)
      else toast.success("Passkey removed")
    })

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <p className="flex-1 text-sm text-muted-foreground">
          Sign in with Face ID, Touch ID or a security key instead of an email code. Remove one you no longer trust,
          such as a lost phone.
        </p>
        <Button type="button" className="h-10 shrink-0 self-start rounded-full px-5 sm:self-auto" disabled={adding} onClick={add}>
          {adding && <Spinner aria-hidden />}
          {adding ? "Adding…" : "Add a passkey"}
        </Button>
      </div>

      {passkeys.length ? (
        <ul className="relative flex flex-col gap-1.5">
          <AnimatePresence mode="popLayout" initial={false}>
            {passkeys.map((p) => (
              <motion.li
                key={p.id}
                layout={!reduce}
                initial={{ opacity: 0, y: reduce ? 0 : 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: reduce ? 1 : 0.97, transition: { duration: 0.2 } }}
                transition={spring}
                className="flex items-center gap-3 rounded-row bg-muted/60 py-2 pr-2 pl-4"
              >
                <KeyRoundIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm">{p.name}</p>
                  <p className="text-xs text-muted-foreground tabular">
                    Added {p.added} · {p.synced ? "Synced across your devices" : "On one device"}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  className="h-10 shrink-0 rounded-full active:scale-95"
                  disabled={removing}
                  onClick={() => {
                    setTarget(p)
                    setConfirming(true)
                  }}
                >
                  Remove
                </Button>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      ) : (
        <p className="rounded-card bg-muted/60 px-5 py-6 text-sm text-muted-foreground">
          No passkeys yet. Add one to sign in without waiting for an email code.
        </p>
      )}

      <AlertDialog open={confirming} onOpenChange={(open) => !removing && setConfirming(open)}>
        <AlertDialogContent className="rounded-tile bg-card">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-lg font-normal">Remove {target?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              It stops signing you in, and you&apos;re signed out on every other device. This one stays signed in. If a
              device was lost, also check the Google accounts and API keys below.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="rounded-b-tile">
            <AlertDialogCancel className="h-10 rounded-full px-4" disabled={removing}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction variant="destructive" className="h-10 rounded-full px-4" disabled={removing} onClick={remove}>
              {removing ? "Removing…" : "Remove passkey"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
