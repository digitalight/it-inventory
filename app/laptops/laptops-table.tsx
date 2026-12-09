// app/laptops/laptops-table.tsx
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
import { DataTable } from "@/components/ui/data-table"
import { columns, LaptopWithStaff } from "./columns"
import { bulkRetireLaptops, bulkDeleteLaptops } from "./actions"
import { toast } from "sonner"
import { Archive, Trash2, X } from "lucide-react"

interface LaptopsTableProps {
  laptops: LaptopWithStaff[]
}

type BulkAction = "retire" | "delete" | null

export function LaptopsTable({ laptops }: LaptopsTableProps) {
  const [selected, setSelected] = useState<LaptopWithStaff[]>([])
  const [confirmAction, setConfirmAction] = useState<BulkAction>(null)
  const [isProcessing, setIsProcessing] = useState(false)

  const selectedIds = selected.map((laptop) => laptop.id)

  const handleConfirm = async () => {
    if (!confirmAction) return

    setIsProcessing(true)
    try {
      const result = confirmAction === "retire"
        ? await bulkRetireLaptops(selectedIds)
        : await bulkDeleteLaptops(selectedIds)

      if (result?.error) {
        toast.error("Error: " + result.error)
      } else {
        toast.success(result?.message || "Bulk action completed successfully")
        setSelected([])
      }
    } finally {
      setIsProcessing(false)
      setConfirmAction(null)
    }
  }

  return (
    <div className="space-y-3">
      {selected.length > 0 && (
        <div className="flex items-center justify-between rounded-lg border border-blue-200 bg-blue-50 px-4 py-2">
          <span className="text-sm font-medium text-blue-900">
            {selected.length} laptop{selected.length !== 1 ? "s" : ""} selected
          </span>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => setConfirmAction("retire")}>
              <Archive className="h-4 w-4 mr-1" />
              Retire Selected
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="text-red-600 border-red-200 hover:bg-red-50"
              onClick={() => setConfirmAction("delete")}
            >
              <Trash2 className="h-4 w-4 mr-1" />
              Delete Selected
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setSelected([])}>
              <X className="h-4 w-4 mr-1" />
              Clear
            </Button>
          </div>
        </div>
      )}

      <DataTable
        columns={columns}
        data={laptops}
        enableRowSelection
        onSelectionChange={setSelected}
      />

      <Dialog open={confirmAction !== null} onOpenChange={(open) => !open && setConfirmAction(null)}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>
              {confirmAction === "retire" ? "Retire Selected Laptops" : "Delete Selected Laptops"}
            </DialogTitle>
            <DialogDescription>
              {confirmAction === "retire"
                ? `Are you sure you want to retire ${selected.length} laptop(s)? Each will be unassigned and marked as Retired.`
                : `Are you sure you want to permanently delete ${selected.length} laptop(s)? This action cannot be undone.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmAction(null)} disabled={isProcessing}>
              Cancel
            </Button>
            <Button
              variant={confirmAction === "delete" ? "destructive" : "default"}
              onClick={handleConfirm}
              disabled={isProcessing}
            >
              {isProcessing ? "Processing..." : confirmAction === "retire" ? "Retire Laptops" : "Delete Laptops"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
