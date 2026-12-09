// app/dashboard/return-actions.ts
"use server";

import { LaptopManager } from "@/lib/laptop-management";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

interface ReturnChecklist {
  chargerIncluded: boolean;
  caseIncluded: boolean;
  hasDamage: boolean;
  damageNotes?: string;
}

export async function returnLaptop(
  laptopId: string,
  staffId: string,
  notes?: string,
  checklist?: ReturnChecklist
) {
  try {
    // Update laptop status to "Returned" which will automatically unassign it
    await LaptopManager.updateLaptopStatus(laptopId, "Returned", {
      reason: "Laptop returned by leaving staff member",
      changedBy: "Dashboard - Staff Departure",
      notes: notes || undefined
    });

    if (checklist) {
      const staff = await prisma.staff.findUnique({ where: { id: staffId } });
      await LaptopManager.recordChecklist(laptopId, {
        type: "Return",
        staffName: staff ? `${staff.firstname} ${staff.lastname}` : undefined,
        chargerIncluded: checklist.chargerIncluded,
        caseIncluded: checklist.caseIncluded,
        hasDamage: checklist.hasDamage,
        damageNotes: checklist.damageNotes || undefined,
        notes: notes || undefined,
        completedBy: "System"
      });
    }

    // Revalidate the dashboard and laptops list to show updated data
    revalidatePath("/");
    revalidatePath("/laptops");
    
    return { success: true, message: "Laptop successfully returned" };
  } catch (error) {
    console.error("Failed to return laptop:", error);
    return { 
      success: false, 
      error: error instanceof Error ? error.message : "Failed to return laptop" 
    };
  }
}
