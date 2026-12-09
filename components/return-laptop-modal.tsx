// components/return-laptop-modal.tsx
"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { toast } from "sonner"
import { Undo2 } from "lucide-react"
import { returnLaptop } from "@/app/dashboard/return-actions"

interface ReturnLaptopModalProps {
  isOpen: boolean
  onClose: () => void
  laptopId: string
  laptopName: string
  staffId: string
  staffName: string
}

export function ReturnLaptopModal({
  isOpen,
  onClose,
  laptopId,
  laptopName,
  staffId,
  staffName,
}: ReturnLaptopModalProps) {
  const [notes, setNotes] = useState("")
  const [chargerIncluded, setChargerIncluded] = useState(true)
  const [caseIncluded, setCaseIncluded] = useState(true)
  const [hasDamage, setHasDamage] = useState(false)
  const [damageNotes, setDamageNotes] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)

  const resetForm = () => {
    setNotes("")
    setChargerIncluded(true)
    setCaseIncluded(true)
    setHasDamage(false)
    setDamageNotes("")
  }

  const handleClose = () => {
    if (!isSubmitting) {
      resetForm()
      onClose()
    }
  }

  const handleReturn = async () => {
    setIsSubmitting(true)
    try {
      const result = await returnLaptop(laptopId, staffId, notes, {
        chargerIncluded,
        caseIncluded,
        hasDamage,
        damageNotes: hasDamage ? damageNotes : undefined,
      })

      if (result.success) {
        toast.success("Laptop returned successfully", {
          description: `${laptopName} has been marked as Returned and unassigned from ${staffName}.`
        })
        resetForm()
        onClose()
      } else {
        toast.error("Failed to return laptop", { description: result.error })
      }
    } catch {
      toast.error("Failed to return laptop", { description: "An unexpected error occurred" })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Undo2 className="h-5 w-5 text-orange-600" />
            Return Laptop
          </DialogTitle>
          <DialogDescription>
            Mark this laptop as returned and unassign it from {staffName}. Its status will be set to &quot;Returned&quot; until it is wiped.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="rounded-lg bg-gray-50 p-3">
            <div className="text-sm">
              <div className="font-medium">{laptopName}</div>
              <div className="text-gray-600">Currently assigned to: {staffName}</div>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Condition Checklist</Label>
            <div className="space-y-2 rounded-lg border p-3">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="return-charger"
                  checked={chargerIncluded}
                  onCheckedChange={(checked) => setChargerIncluded(checked === true)}
                  disabled={isSubmitting}
                />
                <Label htmlFor="return-charger" className="font-normal cursor-pointer">Charger returned</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="return-case"
                  checked={caseIncluded}
                  onCheckedChange={(checked) => setCaseIncluded(checked === true)}
                  disabled={isSubmitting}
                />
                <Label htmlFor="return-case" className="font-normal cursor-pointer">Case/bag returned</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="return-damage"
                  checked={hasDamage}
                  onCheckedChange={(checked) => setHasDamage(checked === true)}
                  disabled={isSubmitting}
                />
                <Label htmlFor="return-damage" className="font-normal cursor-pointer">Visible damage present</Label>
              </div>
              {hasDamage && (
                <Textarea
                  placeholder="Describe the damage..."
                  value={damageNotes}
                  onChange={(e) => setDamageNotes(e.target.value)}
                  disabled={isSubmitting}
                  rows={2}
                />
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="return-notes">Notes (optional)</Label>
            <Textarea
              id="return-notes"
              placeholder="Add any notes about the laptop's condition on return..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              disabled={isSubmitting}
              rows={3}
            />
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={handleClose}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            onClick={handleReturn}
            disabled={isSubmitting}
            className="bg-orange-600 hover:bg-orange-700"
          >
            {isSubmitting ? "Processing..." : "Return Laptop"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
