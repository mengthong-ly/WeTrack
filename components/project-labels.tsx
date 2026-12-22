"use client"

import { MoreHorizontalIcon, PenLineIcon, PlusIcon, Trash2Icon } from "lucide-react"
import Link from "next/link"
import { usePathname, useSearchParams } from "next/navigation"
import { useState, useTransition } from "react"
import { toast } from "sonner"

import { createLabel, deleteLabel, updateLabel } from "@/app/actions"
import { LabelDot } from "@/components/bits"
import { Input } from "@/components/coss/input"
import { setSearchParams } from "@/components/data-table"
import { FormError, FormField } from "@/components/form-page"
import { ColorSwatches } from "@/components/new-project"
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
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import {
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"
import { PROJECT_COLORS } from "@/lib/labels"
import { tasksHref } from "@/lib/routes"
import { type LabelLite, parseHex } from "@/lib/task-labels"

// The sidebar's Labels: a dot and a name each. Picking one shows only its tasks, picking it again shows them all.
export function ProjectLabels({ projectId, labels }: { projectId: string; labels: LabelLite[] }) {
  const { isMobile, setOpenMobile } = useSidebar()
  const onTasks = usePathname() === tasksHref(projectId)
  const picked = useSearchParams().get("label")
  const current = onTasks ? picked : null
  // The subjects stay set while their dialogs animate out, so the titles don't blank.
  const [form, setForm] = useState<{ open: boolean; label?: LabelLite }>({ open: false })
  const [removing, setRemoving] = useState<{ open: boolean; label?: LabelLite }>({ open: false })
  const [pending, start] = useTransition()

  const remove = () =>
    start(async () => {
      const l = removing.label!
      const res = await deleteLabel(l.id)
      if (res.error) return void toast.error(res.error)
      if (current === l.id) setSearchParams({ label: null }, { replace: true })
      setRemoving({ open: false, label: l })
      toast.success("Label deleted")
    })

  return (
    <SidebarGroup>
      <SidebarGroupLabel>Labels</SidebarGroupLabel>
      <SidebarGroupAction aria-label="Add label" onClick={() => setForm({ open: true })}>
        <PlusIcon />
      </SidebarGroupAction>
      <SidebarGroupContent>
        <SidebarMenu>
          {labels.map((l) => (
            <SidebarMenuItem key={l.id}>
              <SidebarMenuButton
                tooltip={l.name}
                isActive={l.id === current}
                render={
                  <Link
                    href={tasksHref(projectId, `label=${l.id}`)}
                    aria-current={l.id === current || undefined}
                    onClick={(e) => {
                      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
                      if (isMobile) setOpenMobile(false)
                      if (!onTasks) return
                      e.preventDefault() // already on the list: filter it in place, keeping its other filters
                      setSearchParams({ label: l.id === current ? null : l.id })
                    }}
                  />
                }
              >
                <span className="grid size-4 shrink-0 place-items-center">
                  <LabelDot color={l.color} className="size-2.5" />
                </span>
                <span>{l.name}</span>
              </SidebarMenuButton>
              <DropdownMenu>
                <DropdownMenuTrigger render={<SidebarMenuAction showOnHover aria-label={`Actions for “${l.name}”`} />}>
                  <MoreHorizontalIcon />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="min-w-36">
                  <DropdownMenuItem onClick={() => setForm({ open: true, label: l })}>
                    <PenLineIcon />
                    Edit label
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onClick={() => setRemoving({ open: true, label: l })}>
                    <Trash2Icon />
                    Delete label
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </SidebarMenuItem>
          ))}
          {labels.length === 0 && (
            <SidebarMenuItem>
              <SidebarMenuButton tooltip="Add a label" className="text-muted-foreground" onClick={() => setForm({ open: true })}>
                <PlusIcon />
                <span>Add a label</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          )}
        </SidebarMenu>
      </SidebarGroupContent>

      <Dialog open={form.open} onOpenChange={(open) => setForm((f) => ({ ...f, open }))}>
        <DialogContent className="rounded-tile bg-card p-5 sm:max-w-md">
          <DialogTitle className="text-lg font-normal">{form.label ? "Edit label" : "New label"}</DialogTitle>
          {/* Unmounts on close, so every open starts from the label as saved. */}
          <LabelForm
            projectId={projectId}
            label={form.label}
            // A new label starts on the next colour along, skipping the grey.
            startColor={PROJECT_COLORS[1 + (labels.length % (PROJECT_COLORS.length - 1))]}
            onDone={() => setForm((f) => ({ ...f, open: false }))}
          />
        </DialogContent>
      </Dialog>

      <AlertDialog open={removing.open} onOpenChange={(open) => !pending && setRemoving((r) => ({ ...r, open }))}>
        <AlertDialogContent className="rounded-tile bg-card">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-lg font-normal">Delete “{removing.label?.name}”?</AlertDialogTitle>
            <AlertDialogDescription>Its tasks stay in the project, without a label.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="rounded-b-tile">
            <AlertDialogCancel className="h-10 rounded-full px-4" disabled={pending}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction variant="destructive" className="h-10 rounded-full px-4" disabled={pending} onClick={remove}>
              {pending ? "Deleting…" : "Delete label"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SidebarGroup>
  )
}

// A name, and a colour picked from the swatches or typed as a code.
function LabelForm({ projectId, label, startColor, onDone }: { projectId: string; label?: LabelLite; startColor: string; onDone: () => void }) {
  const [name, setName] = useState(label?.name ?? "")
  const [code, setCode] = useState(label?.color ?? startColor)
  const [error, setError] = useState<string>()
  const [pending, start] = useTransition()
  const color = parseHex(code)

  const submit = () =>
    start(async () => {
      const input = { name, color: code }
      const res = label ? await updateLabel(label.id, input) : await createLabel(projectId, input)
      if (res.error) return setError(res.error)
      if (!label) toast.success("Label added")
      onDone()
    })

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      <FormField label="Name">
        <Input size="lg" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required autoFocus placeholder="Homepage" />
      </FormField>
      <FormField label="Colour code" hint={`Pick one, or type any hex code like ${PROJECT_COLORS[6]}.`}>
        <ColorSwatches value={color ?? ""} onChange={setCode} />
        <div className="flex w-full items-center gap-3">
          <LabelDot color={color ?? "transparent"} className="size-5" />
          <Input
            size="lg"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            aria-invalid={!color || undefined}
            maxLength={9}
            required
            spellCheck={false}
            autoComplete="off"
          />
        </div>
      </FormField>
      <FormError>{error}</FormError>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" className="h-10 rounded-full px-4" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" className="h-10 rounded-full px-4" disabled={pending || !name.trim() || !color}>
          {pending ? "Saving…" : label ? "Save changes" : "Add label"}
        </Button>
      </div>
    </form>
  )
}
