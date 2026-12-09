// app/devices/devices-table.tsx
"use client";

import { DataTable } from "@/components/ui/data-table";
import { createDeviceColumns, DeviceWithCategory } from "./columns";

interface DevicesTableProps {
  devices: DeviceWithCategory[];
  categories: Array<{ id: string; name: string }>;
}

export function DevicesTable({ devices, categories }: DevicesTableProps) {
  const deviceColumns = createDeviceColumns(categories);

  return (
    <DataTable
      columns={deviceColumns}
      data={devices}
      searchPlaceholder="Search devices by make, model, serial number, category..."
    />
  );
}
