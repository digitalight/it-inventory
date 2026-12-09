"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { StaffSelector } from "@/components/staff-selector"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { useStaffSelection } from "@/hooks/use-staff-selection"
import { assignLaptopToStaff } from "@/app/laptops/actions"
import { toast } from "sonner"
import { UserPlus } from "lucide-react"

interface AssignAvailableLaptopModalProps {
  isOpen: boolean
  onClose: () => void
  laptopId: string
  laptopName: string
}

export function AssignAvailableLaptopModal({ 
  isOpen, 
  onClose, 
  laptopId, 
  laptopName 
}: AssignAvailableLaptopModalProps) {
  const [isAssigning, setIsAssigning] = useState(false)
  const [chargerIncluded, setChargerIncluded] = useState(true)
  const [caseIncluded, setCaseIncluded] = useState(true)
  const [hasDamage, setHasDamage] = useState(false)
  const [damageNotes, setDamageNotes] = useState("")
  
  const {
    selectedStaffId,
    setSelectedStaffId,
    staffMembers,
    isLoading,
    resetSelection,
    getSelectedStaff
  } = useStaffSelection({ 
    onModalOpen: isOpen 
  })

  const resetChecklist = () => {
    setChargerIncluded(true)
    setCaseIncluded(true)
    setHasDamage(false)
    setDamageNotes("")
  }

  const handleAssign = async () => {
    if (!selectedStaffId) {
      toast.error("Please select a staff member")
      return
    }

    setIsAssigning(true)
    try {
      const result = await assignLaptopToStaff(laptopId, selectedStaffId, {
        chargerIncluded,
        caseIncluded,
        hasDamage,
        damageNotes: hasDamage ? damageNotes : undefined,
      })
      
      if (result?.error) {
        toast.error('Error: ' + result.error)
      } else {
        const selectedStaff = getSelectedStaff()
        toast.success(`Laptop assigned to ${selectedStaff?.firstname} ${selectedStaff?.lastname} successfully`)
        onClose()
        resetSelection()
        resetChecklist()
      }
    } catch (error) {
      console.error('Failed to assign laptop:', error)
      toast.error("Failed to assign laptop")
    } finally {
      setIsAssigning(false)
    }
  }

  const handleClose = () => {
    resetSelection()
    resetChecklist()
    onClose()
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="h-5 w-5" />
            Assign {laptopName}
          </DialogTitle>
          <DialogDescription>
            Select a staff member to assign this available laptop to. The laptop status will be changed to &quot;Assigned&quot;.
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-4 py-4">
          <StaffSelector
            selectedStaffId={selectedStaffId}
            onStaffChange={setSelectedStaffId}
            staffMembers={staffMembers}
            isLoading={isLoading}
            noStaffMessage="No staff members available for assignment."
          />

          <div className="space-y-2">
            <Label>Condition Checklist</Label>
            <div className="space-y-2 rounded-lg border p-3">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="assign-charger"
                  checked={chargerIncluded}
                  onCheckedChange={(checked) => setChargerIncluded(checked === true)}
                  disabled={isAssigning}
                />
                <Label htmlFor="assign-charger" className="font-normal cursor-pointer">Charger included</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="assign-case"
                  checked={caseIncluded}
                  onCheckedChange={(checked) => setCaseIncluded(checked === true)}
                  disabled={isAssigning}
                />
                <Label htmlFor="assign-case" className="font-normal cursor-pointer">Case/bag included</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="assign-damage"
                  checked={hasDamage}
                  onCheckedChange={(checked) => setHasDamage(checked === true)}
                  disabled={isAssigning}
                />
                <Label htmlFor="assign-damage" className="font-normal cursor-pointer">Visible damage present</Label>
              </div>
              {hasDamage && (
                <Textarea
                  placeholder="Describe the damage..."
                  value={damageNotes}
                  onChange={(e) => setDamageNotes(e.target.value)}
                  disabled={isAssigning}
                  rows={2}
                />
              )}
            </div>
          </div>
        </div>

        <div className="flex justify-end space-x-2">
          <Button variant="outline" onClick={handleClose} disabled={isAssigning}>
            Cancel
          </Button>
          <Button 
            onClick={handleAssign} 
            disabled={!selectedStaffId || isAssigning || staffMembers.length === 0}
          >
            {isAssigning ? 'Assigning...' : 'Assign Laptop'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
