"use client"

import { useState, useTransition } from "react"
import { ArrowDown, ArrowUp, Pencil, Plus, RotateCcw, Trash2, Check, X } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  addLeaverSystem,
  moveLeaverSystem,
  removeLeaverSystem,
  restoreLeaverSystem,
  updateLeaverSystem,
} from "./actions"

interface SystemRow {
  id: string
  name: string
  description: string | null
  isActive: boolean
}

export function LeaverSystemsManager({ systems }: { systems: SystemRow[] }) {
  const [pending, startTransition] = useTransition()
  const [newName, setNewName] = useState("")
  const [newDescription, setNewDescription] = useState("")
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState("")
  const [editDescription, setEditDescription] = useState("")

  const active = systems.filter((s) => s.isActive)
  const archived = systems.filter((s) => !s.isActive)

  function run(action: () => Promise<{ error?: string; archived?: boolean } | undefined>, success?: string, onOk?: () => void) {
    startTransition(async () => {
      const result = await action()
      if (result?.error) {
        toast.error(result.error)
        return
      }
      if (result?.archived) toast.success("System archived - past leaver records are kept")
      else if (success) toast.success(success)
      onOk?.()
    })
  }

  function startEdit(system: SystemRow) {
    setEditingId(system.id)
    setEditName(system.name)
    setEditDescription(system.description ?? "")
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Add a system</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            className="flex flex-col gap-2 sm:flex-row"
            onSubmit={(e) => {
              e.preventDefault()
              run(() => addLeaverSystem(newName, newDescription), "System added", () => {
                setNewName("")
                setNewDescription("")
              })
            }}
          >
            <Input placeholder="System name, e.g. Google Workspace" value={newName} onChange={(e) => setNewName(e.target.value)} required />
            <Input placeholder="Instructions (optional)" value={newDescription} onChange={(e) => setNewDescription(e.target.value)} />
            <Button type="submit" disabled={pending} className="gap-2">
              <Plus className="h-4 w-4" />
              Add
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Checklist systems</CardTitle>
          <CardDescription>Shown, in this order, on every leaver&apos;s checklist.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {active.length === 0 && <p className="text-sm text-muted-foreground">No systems yet.</p>}
          {active.map((system, index) => (
            <div key={system.id} className="flex items-center gap-2 rounded-md border p-3">
              {editingId === system.id ? (
                <>
                  <Input value={editName} onChange={(e) => setEditName(e.target.value)} />
                  <Input value={editDescription} onChange={(e) => setEditDescription(e.target.value)} placeholder="Instructions (optional)" />
                  <Button
                    size="icon"
                    variant="ghost"
                    disabled={pending}
                    onClick={() => run(() => updateLeaverSystem(system.id, editName, editDescription), "System updated", () => setEditingId(null))}
                  >
                    <Check className="h-4 w-4" />
                  </Button>
                  <Button size="icon" variant="ghost" onClick={() => setEditingId(null)}>
                    <X className="h-4 w-4" />
                  </Button>
                </>
              ) : (
                <>
                  <div className="flex-1">
                    <div className="font-medium">{system.name}</div>
                    {system.description && <div className="text-sm text-muted-foreground">{system.description}</div>}
                  </div>
                  <Button size="icon" variant="ghost" disabled={pending || index === 0} onClick={() => run(() => moveLeaverSystem(system.id, "up"))}>
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button size="icon" variant="ghost" disabled={pending || index === active.length - 1} onClick={() => run(() => moveLeaverSystem(system.id, "down"))}>
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                  <Button size="icon" variant="ghost" onClick={() => startEdit(system)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    disabled={pending}
                    onClick={() => {
                      if (confirm(`Remove "${system.name}" from the leavers checklist?\n\nIf it has already been signed off for any leaver it is archived so the audit history is kept.`)) {
                        run(() => removeLeaverSystem(system.id), "System removed")
                      }
                    }}
                  >
                    <Trash2 className="h-4 w-4 text-red-600" />
                  </Button>
                </>
              )}
            </div>
          ))}
        </CardContent>
      </Card>

      {archived.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Archived systems</CardTitle>
            <CardDescription>No longer on checklists. Their past sign-offs are kept.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {archived.map((system) => (
              <div key={system.id} className="flex items-center gap-2 rounded-md border p-3 text-muted-foreground">
                <div className="flex-1">
                  {system.name} <Badge variant="outline">Archived</Badge>
                </div>
                <Button size="sm" variant="outline" disabled={pending} className="gap-2" onClick={() => run(() => restoreLeaverSystem(system.id), "System restored")}>
                  <RotateCcw className="h-4 w-4" />
                  Restore
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
