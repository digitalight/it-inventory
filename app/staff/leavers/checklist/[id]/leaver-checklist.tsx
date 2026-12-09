"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent } from "@/components/ui/card"
import { setLeaverCheck } from "@/app/staff/leavers/actions"
import type { LeaverCheckStatus } from "@/lib/leavers"

interface Item {
  systemId: string
  name: string
  description: string | null
  status: LeaverCheckStatus
  notes: string
  completedBy: string | null
  completedAt: string | null
}

const OPTIONS: { value: LeaverCheckStatus; label: string }[] = [
  { value: "Pending", label: "Pending" },
  { value: "Done", label: "Deactivated" },
  { value: "NotApplicable", label: "N/A" },
]

function ChecklistRow({ staffId, item }: { staffId: string; item: Item }) {
  const [pending, startTransition] = useTransition()
  const [notes, setNotes] = useState(item.notes)

  function save(status: LeaverCheckStatus, noteText: string) {
    startTransition(async () => {
      const result = await setLeaverCheck(staffId, item.systemId, status, noteText)
      if (result?.error) toast.error(result.error)
    })
  }

  return (
    <Card>
      <CardContent className="space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-medium">{item.name}</div>
            {item.description && <div className="text-sm text-muted-foreground">{item.description}</div>}
          </div>
          <div className="flex gap-1">
            {OPTIONS.map((o) => (
              <Button
                key={o.value}
                size="sm"
                disabled={pending}
                variant={item.status === o.value ? "default" : "outline"}
                onClick={() => item.status !== o.value && save(o.value, notes)}
              >
                {o.label}
              </Button>
            ))}
          </div>
        </div>
        <Input
          placeholder="Notes (optional)"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          onBlur={() => notes !== item.notes && save(item.status, notes)}
        />
        {item.completedAt && item.status !== "Pending" && (
          <div className="text-xs text-muted-foreground">
            Confirmed by {item.completedBy ?? "unknown"} on {new Date(item.completedAt).toLocaleString("en-GB")}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

export function LeaverChecklist({ staffId, items }: { staffId: string; items: Item[] }) {
  if (items.length === 0) {
    return <p className="text-muted-foreground">No systems are configured. An admin can add them under Leaver Systems.</p>
  }
  return (
    <div className="space-y-3">
      {items.map((item) => (
        <ChecklistRow key={`${item.systemId}-${item.status}-${item.notes}`} staffId={staffId} item={item} />
      ))}
    </div>
  )
}
