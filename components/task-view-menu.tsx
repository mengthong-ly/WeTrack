"use client"

import { SlidersHorizontalIcon } from "lucide-react"

import { Button } from "@/components/coss/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"

export type MenuChoice = {
  label: string
  value: string
  onChange: (value: string) => void
  options: { value: string; label: React.ReactNode }[]
}

// How the list is shown and filtered, behind one button. `summary` names the filters that are on, so a shortened
// list never looks like the whole one.
export function TaskViewMenu({ summary, choices }: { summary: string; choices: MenuChoice[] }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" />}>
        <SlidersHorizontalIcon />
        <span className="max-w-40 truncate">{summary || "View"}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-48">
        {choices.map((c, i) => (
          <DropdownMenuGroup key={c.label}>
            {i > 0 && <DropdownMenuSeparator />}
            <DropdownMenuLabel>{c.label}</DropdownMenuLabel>
            <DropdownMenuRadioGroup value={c.value} onValueChange={c.onChange}>
              {c.options.map((o) => (
                <DropdownMenuRadioItem key={o.value} value={o.value} closeOnClick>
                  {o.label}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuGroup>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
