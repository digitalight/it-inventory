"use client";

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Laptop } from "lucide-react";
import { getStaffHistory } from "@/app/staff/actions";

type HistoryEntry = {
  id: string;
  assignedAt: Date;
  unassignedAt: Date | null;
  reason: string | null;
  assignedBy: string | null;
  laptop: {
    make: string;
    model: string;
    serialNumber: string;
  };
};

interface StaffHistoryModalProps {
  staffId: string;
  staffName: string;
  isOpen: boolean;
  onClose: () => void;
}

export function StaffHistoryModal({ staffId, staffName, isOpen, onClose }: StaffHistoryModalProps) {
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setLoading(true);
    getStaffHistory(staffId).then((result) => {
      if (result.success && result.data) {
        setHistory(result.data as HistoryEntry[]);
      }
      setLoading(false);
    });
  }, [isOpen, staffId]);

  const current = history.filter((h) => !h.unassignedAt);
  const past = history.filter((h) => h.unassignedAt);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[600px] max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Laptop className="h-5 w-5" />
            Laptop History — {staffName}
          </DialogTitle>
          <DialogDescription>
            All laptops assigned to this staff member
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="py-8 text-center text-gray-500">Loading history...</div>
        ) : history.length === 0 ? (
          <div className="py-8 text-center text-gray-500">No laptop history found for this staff member.</div>
        ) : (
          <div className="space-y-6 mt-2">
            {/* Current laptops */}
            {current.length > 0 && (
              <div>
                <h3 className="text-sm font-semibold text-gray-700 mb-3">Currently Assigned</h3>
                <div className="space-y-2">
                  {current.map((entry) => (
                    <div key={entry.id} className="flex items-start justify-between rounded-lg border border-green-200 bg-green-50 p-3 gap-4">
                      <div>
                        <p className="font-medium text-sm">
                          {entry.laptop.make} {entry.laptop.model}
                        </p>
                        <p className="text-xs text-gray-500">S/N: {entry.laptop.serialNumber}</p>
                        <p className="text-xs text-gray-400 mt-1">
                          Assigned: {new Date(entry.assignedAt).toLocaleDateString('en-GB')}
                        </p>
                        {entry.reason && (
                          <p className="text-xs text-gray-400">Reason: {entry.reason}</p>
                        )}
                      </div>
                      <Badge className="bg-green-100 text-green-700 border-green-300 shrink-0">Current</Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Past laptops */}
            {past.length > 0 && (
              <div>
                <h3 className="text-sm font-semibold text-gray-700 mb-3">Previous Laptops</h3>
                <div className="space-y-2">
                  {past.map((entry) => (
                    <div key={entry.id} className="flex items-start justify-between rounded-lg border border-gray-200 bg-gray-50 p-3 gap-4">
                      <div>
                        <p className="font-medium text-sm">
                          {entry.laptop.make} {entry.laptop.model}
                        </p>
                        <p className="text-xs text-gray-500">S/N: {entry.laptop.serialNumber}</p>
                        <p className="text-xs text-gray-400 mt-1">
                          {new Date(entry.assignedAt).toLocaleDateString('en-GB')} → {new Date(entry.unassignedAt!).toLocaleDateString('en-GB')}
                        </p>
                        {entry.reason && (
                          <p className="text-xs text-gray-400">Reason: {entry.reason}</p>
                        )}
                      </div>
                      <Badge variant="outline" className="text-gray-500 shrink-0">Returned</Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
