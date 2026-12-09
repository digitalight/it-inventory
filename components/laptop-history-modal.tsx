// components/laptop-history-modal.tsx
"use client";

import { useState, useEffect, ReactNode } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { User, Settings, ClipboardCheck } from "lucide-react";
import { getLaptopHistory } from "@/app/laptops/history-actions";

interface StatusHistoryItem {
  id: string;
  fromStatus: string | null;
  toStatus: string;
  reason?: string | null;
  changedBy?: string | null;
  changedAt: Date;
}

interface AssignmentHistoryItem {
  id: string;
  assignedAt: Date;
  unassignedAt?: Date | null;
  reason?: string | null;
  assignedBy?: string | null;
  staff: {
    firstname: string;
    lastname: string;
    email: string;
  } | null;
}

interface ChecklistHistoryItem {
  id: string;
  type: string;
  staffName?: string | null;
  chargerIncluded: boolean;
  caseIncluded: boolean;
  hasDamage: boolean;
  damageNotes?: string | null;
  notes?: string | null;
  completedBy?: string | null;
  createdAt: Date;
}

interface LaptopHistoryModalProps {
  laptopId: string;
  laptopName: string;
  isOpen?: boolean;
  onClose?: () => void;
  triggerButton?: ReactNode;
}

interface HistoryItem {
  type: 'status' | 'assignment' | 'checklist';
  date: Date;
  description: string;
  reason?: string;
  changedBy?: string;
  staff?: {
    firstname: string;
    lastname: string;
    email: string;
  } | null;
  fromStatus?: string | null;
  toStatus?: string;
  checklist?: ChecklistHistoryItem;
}

function getTimelineDotColor(type: HistoryItem['type']) {
  if (type === 'status') return 'bg-blue-500';
  if (type === 'checklist') return 'bg-purple-500';
  return 'bg-green-500';
}

function getTimelineIcon(type: HistoryItem['type']) {
  if (type === 'status') return <Settings className="h-4 w-4 text-blue-500" />;
  if (type === 'checklist') return <ClipboardCheck className="h-4 w-4 text-purple-500" />;
  return <User className="h-4 w-4 text-green-500" />;
}

function getTimelineBadgeLabel(type: HistoryItem['type']) {
  if (type === 'status') return 'Status Change';
  if (type === 'checklist') return 'Checklist';
  return 'Assignment';
}

function HistoryTimeline({ history, loading }: { history: HistoryItem[]; loading: boolean }) {
  if (loading) {
    return <div className="text-center py-8">Loading history...</div>;
  }

  if (history.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500">
        No history available for this laptop.
      </div>
    );
  }

  return (
    <div className="space-y-4 max-h-96 overflow-y-auto">
      {history.map((item, index) => (
        <div key={index} className="border-l-4 border-gray-200 pl-4 pb-4 relative">
          {/* Timeline dot */}
          <div className={`absolute -left-2 w-4 h-4 rounded-full ${getTimelineDotColor(item.type)}`} />

          <div className="flex items-start justify-between">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-2">
                {getTimelineIcon(item.type)}
                <span className="font-medium text-gray-900">{item.description}</span>
              </div>

              <div className="text-sm text-gray-600 space-y-1 ml-6">
                <div className="flex items-center gap-4">
                  <span className="font-medium">
                    {item.date.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' })} at {item.date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  <Badge variant={item.type === 'status' ? 'default' : item.type === 'checklist' ? 'outline' : 'secondary'}>
                    {getTimelineBadgeLabel(item.type)}
                  </Badge>
                </div>

                {item.reason && (
                  <div><span className="font-medium">Reason:</span> {item.reason}</div>
                )}

                {item.changedBy && (
                  <div><span className="font-medium">Changed by:</span> {item.changedBy}</div>
                )}

                {item.staff && (
                  <div><span className="font-medium">Staff:</span> {item.staff.firstname} {item.staff.lastname} ({item.staff.email})</div>
                )}

                {item.checklist && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Badge variant={item.checklist.chargerIncluded ? 'default' : 'destructive'} className="text-xs">
                      {item.checklist.chargerIncluded ? 'Charger ✓' : 'Charger missing'}
                    </Badge>
                    <Badge variant={item.checklist.caseIncluded ? 'default' : 'destructive'} className="text-xs">
                      {item.checklist.caseIncluded ? 'Case ✓' : 'Case missing'}
                    </Badge>
                    <Badge variant={item.checklist.hasDamage ? 'destructive' : 'default'} className="text-xs">
                      {item.checklist.hasDamage ? 'Damage reported' : 'No damage'}
                    </Badge>
                    {item.checklist.hasDamage && item.checklist.damageNotes && (
                      <div className="w-full text-xs"><span className="font-medium">Damage notes:</span> {item.checklist.damageNotes}</div>
                    )}
                    {item.checklist.notes && (
                      <div className="w-full text-xs"><span className="font-medium">Notes:</span> {item.checklist.notes}</div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function LaptopHistoryModal({ 
  laptopId, 
  laptopName, 
  isOpen, 
  onClose, 
  triggerButton 
}: LaptopHistoryModalProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(false);

  // Use internal state if no external state provided
  const isModalOpen = isOpen !== undefined ? isOpen : internalOpen;
  const handleClose = onClose || (() => setInternalOpen(false));

  // Load history when modal opens
  useEffect(() => {
    if (isModalOpen) {
      const loadHistory = async () => {
        setLoading(true);
        try {
          const result = await getLaptopHistory(laptopId);
          
          if (result.success && result.data) {
            const { statusHistory, assignmentHistory, checklists } = result.data;
            
            // Convert status history to HistoryItem format
            const statusItems: HistoryItem[] = statusHistory.map((item: StatusHistoryItem) => ({
              type: 'status',
              date: new Date(item.changedAt),
              description: `Status changed from ${item.fromStatus || 'Unknown'} to ${item.toStatus}`,
              reason: item.reason || undefined,
              changedBy: item.changedBy || undefined,
              fromStatus: item.fromStatus,
              toStatus: item.toStatus
            }));

            // Convert assignment history to HistoryItem format
            const assignmentItems: HistoryItem[] = assignmentHistory.map((item: AssignmentHistoryItem) => ({
              type: 'assignment',
              date: new Date(item.assignedAt),
              description: item.unassignedAt 
                ? `Assigned to ${item.staff?.firstname || 'Unknown'} ${item.staff?.lastname || 'User'} (returned on ${new Date(item.unassignedAt).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' })})`
                : `Assigned to ${item.staff?.firstname || 'Unknown'} ${item.staff?.lastname || 'User'} (currently assigned)`,
              reason: item.reason || undefined,
              changedBy: item.assignedBy || undefined,
              staff: item.staff
            }));

            // Convert condition checklists to HistoryItem format
            const checklistItems: HistoryItem[] = (checklists || []).map((item: ChecklistHistoryItem) => ({
              type: 'checklist',
              date: new Date(item.createdAt),
              description: `${item.type} condition checklist${item.staffName ? ` for ${item.staffName}` : ''}`,
              changedBy: item.completedBy || undefined,
              checklist: item
            }));

            // Combine and sort by date (newest first)
            const allHistory = [...statusItems, ...assignmentItems, ...checklistItems]
              .sort((a, b) => b.date.getTime() - a.date.getTime());

            setHistory(allHistory);
          } else {
            console.error('Failed to load history:', result.error);
            setHistory([]);
          }
        } catch (error) {
          console.error('Failed to load history:', error);
          setHistory([]);
        } finally {
          setLoading(false);
        }
      };

      loadHistory();
    }
  }, [isModalOpen, laptopId]);

  // If triggerButton is provided, use DialogTrigger pattern
  if (triggerButton) {
    return (
      <Dialog open={internalOpen} onOpenChange={setInternalOpen}>
        <DialogTrigger asChild>
          {triggerButton}
        </DialogTrigger>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Laptop History: {laptopName}</DialogTitle>
            <DialogDescription>
              Complete history of status changes, assignments and condition checklists for this laptop.
            </DialogDescription>
          </DialogHeader>
          
          <div className="mt-4">
            <HistoryTimeline history={history} loading={loading} />
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={isModalOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Laptop History: {laptopName}</DialogTitle>
          <DialogDescription>
            Complete history of status changes, assignments and condition checklists for this laptop.
          </DialogDescription>
        </DialogHeader>
        
        <div className="mt-4">
          <HistoryTimeline history={history} loading={loading} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
