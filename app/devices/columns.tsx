// app/devices/columns.tsx
"use client";

import { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MoreHorizontal, MonitorSmartphone } from "lucide-react";
import { EditDeviceModal } from "@/components/edit-device-modal";
import { DeleteDeviceModal } from "@/components/delete-device-modal";

export type DeviceWithCategory = {
  id: string;
  make: string;
  model: string;
  serialNumber: string;
  status: string;
  notes?: string | null;
  category: {
    id: string;
    name: string;
  };
  createdAt: Date;
  updatedAt: Date;
};

function getStatusBadgeVariant(status: string) {
  switch (status) {
    case "Available":
      return "default";
    case "In Use":
      return "secondary";
    case "Repair":
      return "destructive";
    case "Retired":
      return "outline";
    default:
      return "outline";
  }
}

export function createDeviceColumns(categories: Array<{ id: string; name: string }>): ColumnDef<DeviceWithCategory>[] {
  return [
    {
      accessorKey: "make",
      header: "Device",
      cell: ({ row }) => {
        const device = row.original;
        return (
          <div className="flex items-center gap-2">
            <MonitorSmartphone className="h-4 w-4 text-gray-500" />
            <div>
              <div className="font-medium">{device.make} {device.model}</div>
              <div className="text-sm text-gray-500">#{device.serialNumber}</div>
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: "category.name",
      header: "Category",
      cell: ({ row }) => {
        return (
          <Badge variant="outline" className="font-normal">
            {row.original.category.name}
          </Badge>
        );
      },
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => {
        const status = row.original.status;
        return (
          <Badge variant={getStatusBadgeVariant(status)}>
            {status}
          </Badge>
        );
      },
    },
    {
      accessorKey: "notes",
      header: "Notes",
      cell: ({ row }) => {
        const notes = row.original.notes;
        return notes ? (
          <span className="text-sm">{notes}</span>
        ) : (
          <span className="text-sm text-gray-400">—</span>
        );
      },
    },
    {
      id: "actions",
      cell: ({ row }) => {
        const device = row.original;

        return (
          <div className="flex items-center gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="h-8 w-8 p-0">
                  <span className="sr-only">Open menu</span>
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>Actions</DropdownMenuLabel>
                <DropdownMenuItem
                  onClick={() => navigator.clipboard.writeText(device.id)}
                >
                  Copy device ID
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <EditDeviceModal
                    device={{
                      id: device.id,
                      make: device.make,
                      model: device.model,
                      serialNumber: device.serialNumber,
                      status: device.status,
                      notes: device.notes,
                      categoryId: device.category.id
                    }}
                    categories={categories}
                    triggerButton={
                      <div className="relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none transition-colors hover:bg-accent hover:text-accent-foreground">
                        Edit Device
                      </div>
                    }
                  />
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <DeleteDeviceModal
                    device={{
                      id: device.id,
                      make: device.make,
                      model: device.model,
                      serialNumber: device.serialNumber
                    }}
                    triggerButton={
                      <div className="relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none transition-colors hover:bg-accent hover:text-accent-foreground text-red-600">
                        Delete Device
                      </div>
                    }
                  />
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        );
      },
    },
  ];
}
