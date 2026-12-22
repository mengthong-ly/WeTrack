"use client"

import { MailIcon } from "lucide-react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { useState, useTransition } from "react"
import { toast } from "sonner"

import { unlinkGoogle } from "@/app/actions"
import { spring } from "@/components/motion-bits"
import { thisPushEndpoint } from "@/components/passkeys-card"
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

export type GoogleAccountRow = { id: string; email: string; linked: string; calendar: boolean }

// Google accounts linked to you (Team page, shown only when there is one). Each signs in as you, even with another
// address, so one you don't know is someone else's way in: unlinking it also signs out your other devices
// (unlinkGoogle). Same rows and dialog as PasskeysCard.
export function GoogleAccountsCard({ accounts }: { accounts: GoogleAccountRow[] }) {
  const reduce = useReducedMotion()
  // The row being unlinked stays set while the dialog animates out, so its title doesn't blank.
  const [target, setTarget] = useState<GoogleAccountRow>()
  const [confirming, setConfirming] = useState(false)
  const [unlinking, startUnlink] = useTransition()

  const unlink = () =>
    startUnlink(async () => {
      if (!target) return
      const res = await unlinkGoogle(target.id, await thisPushEndpoint())
      setConfirming(false)
      if (res.error) toast.error(res.error)
      else toast.success("Google account unlinked")
    })

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        Each of these can sign you in to WeTrack. Unlink one you don&apos;t know.
      </p>

      <ul className="relative flex flex-col gap-1.5">
        <AnimatePresence mode="popLayout" initial={false}>
          {accounts.map((a) => (
            <motion.li
              key={a.id}
              layout={!reduce}
              initial={{ opacity: 0, y: reduce ? 0 : 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: reduce ? 1 : 0.97, transition: { duration: 0.2 } }}
              transition={spring}
              className="flex items-center gap-3 rounded-row bg-muted/60 py-2 pr-2 pl-4"
            >
              <MailIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm">{a.email}</p>
                <p className="text-xs text-muted-foreground tabular">
                  Linked {a.linked}
                  {a.calendar && " · Gets your meetings on its calendar"}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                className="h-10 shrink-0 rounded-full active:scale-95"
                disabled={unlinking}
                onClick={() => {
                  setTarget(a)
                  setConfirming(true)
                }}
              >
                Unlink
              </Button>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>

      <AlertDialog open={confirming} onOpenChange={(open) => !unlinking && setConfirming(open)}>
        <AlertDialogContent className="rounded-tile bg-card">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-lg font-normal wrap-anywhere">Unlink {target?.email}?</AlertDialogTitle>
            <AlertDialogDescription>
              It stops signing you in{target?.calendar && " and stops getting your meetings"}, and you&apos;re signed
              out on every other device. This one stays signed in, and your email still signs you in.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="rounded-b-tile">
            <AlertDialogCancel className="h-10 rounded-full px-4" disabled={unlinking}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction variant="destructive" className="h-10 rounded-full px-4" disabled={unlinking} onClick={unlink}>
              {unlinking ? "Unlinking…" : "Unlink"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
