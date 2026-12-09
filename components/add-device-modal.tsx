// components/add-device-modal.tsx
"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Edit, Trash2 } from "lucide-react";
import { createDevice, getCategories } from "@/app/devices/actions";
import { toast } from "sonner";
import { AddDeviceCategoryModal } from "./add-device-category-modal";
import { EditDeviceCategoryModal } from "./edit-device-category-modal";
import { ConfirmDeleteDialog } from "./confirm-delete-dialog";

interface Category {
  id: string;
  name: string;
  description?: string | null;
}

interface AddDeviceModalProps {
  categories: Category[];
}

const STATUS_OPTIONS = ["Available", "In Use", "Repair", "Retired"];

export function AddDeviceModal({ categories: initialCategories }: AddDeviceModalProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [categories, setCategories] = useState<Category[]>(initialCategories);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingCategory, setDeletingCategory] = useState(false);

  async function refreshCategories() {
    try {
      const updatedCategories = await getCategories();
      setCategories(updatedCategories);
    } catch (error) {
      console.error('Failed to refresh categories:', error);
    }
  }

  async function handleDeleteCategory() {
    if (!selectedCategoryId) return;

    setDeletingCategory(true);
    try {
      const { deleteCategory } = await import("@/app/devices/actions");
      const result = await deleteCategory(selectedCategoryId);
      if (result.success) {
        toast.success("Category deleted successfully!");
        handleCategoryDeleted();
        setDeleteDialogOpen(false);
      } else {
        toast.error(result.error || "Failed to delete category");
      }
    } catch {
      toast.error("Failed to delete category");
    } finally {
      setDeletingCategory(false);
    }
  }

  function handleCategoryCreated() {
    refreshCategories();
  }

  function handleCategoryUpdated() {
    refreshCategories();
  }

  function handleCategoryDeleted() {
    refreshCategories();
    setSelectedCategoryId("");
  }

  async function handleSubmit(formData: FormData) {
    setLoading(true);
    try {
      const result = await createDevice(formData);
      if (result.success) {
        toast.success("Device created successfully!");
        setOpen(false);
        const form = document.getElementById('add-device-form') as HTMLFormElement;
        form?.reset();
        setSelectedCategoryId("");
      } else {
        toast.error(result.error || "Failed to create device");
      }
    } catch {
      toast.error("Failed to create device");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Add Device
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Add New Device</DialogTitle>
          <DialogDescription>
            Add a new device to your inventory. Fill in the details below.
          </DialogDescription>
        </DialogHeader>

        <form id="add-device-form" action={handleSubmit} className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-2">
              <Label htmlFor="categoryId">Category *</Label>
              <div className="flex items-center space-x-2">
                <AddDeviceCategoryModal
                  triggerButton={
                    <Button type="button" variant="outline" size="sm">
                      <Plus className="h-3 w-3 mr-1" />
                      Add
                    </Button>
                  }
                  onSuccess={handleCategoryCreated}
                />
                {selectedCategoryId && (
                  <>
                    <EditDeviceCategoryModal
                      category={{
                        id: categories.find(c => c.id === selectedCategoryId)?.id || "",
                        name: categories.find(c => c.id === selectedCategoryId)?.name || "",
                        description: categories.find(c => c.id === selectedCategoryId)?.description || undefined
                      }}
                      triggerButton={
                        <Button type="button" variant="outline" size="sm">
                          <Edit className="h-3 w-3 mr-1" />
                          Edit
                        </Button>
                      }
                      onSuccess={handleCategoryUpdated}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setDeleteDialogOpen(true)}
                    >
                      <Trash2 className="h-3 w-3 mr-1" />
                      Delete
                    </Button>
                  </>
                )}
              </div>
            </div>
            <Select
              name="categoryId"
              required
              value={selectedCategoryId}
              onValueChange={setSelectedCategoryId}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select a category" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((category) => (
                  <SelectItem key={category.id} value={category.id}>
                    {category.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="make">Make *</Label>
              <Input
                id="make"
                name="make"
                placeholder="e.g., Logitech"
                required
              />
            </div>
            <div>
              <Label htmlFor="model">Model *</Label>
              <Input
                id="model"
                name="model"
                placeholder="e.g., C920"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="serialNumber">Serial Number *</Label>
              <Input
                id="serialNumber"
                name="serialNumber"
                placeholder="Enter serial number"
                required
              />
            </div>
            <div>
              <Label htmlFor="status">Status</Label>
              <Select name="status" defaultValue="Available">
                <SelectTrigger>
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map((status) => (
                    <SelectItem key={status} value={status}>
                      {status}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              name="notes"
              placeholder="Additional notes about this device..."
              rows={3}
            />
          </div>

          <div className="flex justify-end space-x-2 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Creating..." : "Create Device"}
            </Button>
          </div>
        </form>

        <ConfirmDeleteDialog
          isOpen={deleteDialogOpen}
          onClose={() => setDeleteDialogOpen(false)}
          title="Delete Category"
          description="Are you sure you want to delete this category?"
          itemName={categories.find(c => c.id === selectedCategoryId)?.name || ""}
          onConfirm={handleDeleteCategory}
          isDeleting={deletingCategory}
        />
      </DialogContent>
    </Dialog>
  );
}
