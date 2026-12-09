// app/devices/actions.ts
"use server";

import { DeviceManager, DeviceStatus } from "@/lib/device-management";
import { revalidatePath } from "next/cache";

export async function getDevices() {
  try {
    return await DeviceManager.getDevices();
  } catch (error) {
    console.error('Failed to get devices:', error);
    return [];
  }
}

export async function getCategories() {
  try {
    return await DeviceManager.getCategories();
  } catch (error) {
    console.error('Failed to get device categories:', error);
    return [];
  }
}

export async function getDeviceStats() {
  try {
    return await DeviceManager.getDeviceStats();
  } catch (error) {
    console.error('Failed to get device stats:', error);
    return {
      totalDevices: 0,
      totalCategories: 0,
      availableCount: 0,
      inUseCount: 0,
      repairCount: 0,
      retiredCount: 0
    };
  }
}

export async function createCategory(formData: FormData) {
  try {
    const name = formData.get('name') as string;
    const description = formData.get('description') as string;

    if (!name?.trim()) {
      return { success: false, error: 'Category name is required' };
    }

    await DeviceManager.createCategory({
      name: name.trim(),
      description: description?.trim() || undefined
    });

    revalidatePath('/devices');
    return { success: true };
  } catch (error) {
    console.error('Failed to create category:', error);
    return { success: false, error: 'Failed to create category' };
  }
}

export async function updateCategory(formData: FormData) {
  try {
    const id = formData.get('id') as string;
    const name = formData.get('name') as string;
    const description = formData.get('description') as string;

    if (!id) {
      return { success: false, error: 'Category ID is required' };
    }

    if (!name?.trim()) {
      return { success: false, error: 'Category name is required' };
    }

    await DeviceManager.updateCategory(id, {
      name: name.trim(),
      description: description?.trim() || undefined
    });

    revalidatePath('/devices');
    return { success: true };
  } catch (error) {
    console.error('Failed to update category:', error);
    return { success: false, error: 'Failed to update category' };
  }
}

export async function deleteCategory(id: string) {
  try {
    if (!id) {
      return { success: false, error: 'Category ID is required' };
    }

    const category = await DeviceManager.getCategoryById(id);
    if (!category) {
      return { success: false, error: 'Category not found' };
    }

    if (category._count.devices > 0) {
      return { success: false, error: 'Cannot delete category with existing devices' };
    }

    await DeviceManager.deleteCategory(id);

    revalidatePath('/devices');
    return { success: true };
  } catch (error) {
    console.error('Failed to delete category:', error);
    return { success: false, error: 'Failed to delete category' };
  }
}

export async function createDevice(formData: FormData) {
  try {
    const make = formData.get('make') as string;
    const model = formData.get('model') as string;
    const serialNumber = formData.get('serialNumber') as string;
    const categoryId = formData.get('categoryId') as string;
    const status = (formData.get('status') as DeviceStatus) || 'Available';
    const notes = formData.get('notes') as string;

    if (!make?.trim()) {
      return { success: false, error: 'Make is required' };
    }

    if (!model?.trim()) {
      return { success: false, error: 'Model is required' };
    }

    if (!serialNumber?.trim()) {
      return { success: false, error: 'Serial number is required' };
    }

    if (!categoryId) {
      return { success: false, error: 'Category is required' };
    }

    await DeviceManager.createDevice({
      make: make.trim(),
      model: model.trim(),
      serialNumber: serialNumber.trim(),
      categoryId,
      status,
      notes: notes?.trim() || undefined
    });

    revalidatePath('/devices');
    return { success: true };
  } catch (error) {
    console.error('Failed to create device:', error);
    if (error instanceof Error && error.message.includes('Unique constraint')) {
      return { success: false, error: 'A device with this serial number already exists' };
    }
    return { success: false, error: 'Failed to create device' };
  }
}

export async function updateDevice(formData: FormData) {
  try {
    const id = formData.get('id') as string;
    const make = formData.get('make') as string;
    const model = formData.get('model') as string;
    const serialNumber = formData.get('serialNumber') as string;
    const categoryId = formData.get('categoryId') as string;
    const status = formData.get('status') as DeviceStatus;
    const notes = formData.get('notes') as string;

    if (!id) {
      return { success: false, error: 'Device ID is required' };
    }

    if (!make?.trim()) {
      return { success: false, error: 'Make is required' };
    }

    if (!model?.trim()) {
      return { success: false, error: 'Model is required' };
    }

    if (!serialNumber?.trim()) {
      return { success: false, error: 'Serial number is required' };
    }

    if (!categoryId) {
      return { success: false, error: 'Category is required' };
    }

    await DeviceManager.updateDevice(id, {
      make: make.trim(),
      model: model.trim(),
      serialNumber: serialNumber.trim(),
      categoryId,
      status,
      notes: notes?.trim() || undefined
    });

    revalidatePath('/devices');
    return { success: true };
  } catch (error) {
    console.error('Failed to update device:', error);
    if (error instanceof Error && error.message.includes('Unique constraint')) {
      return { success: false, error: 'A device with this serial number already exists' };
    }
    return { success: false, error: 'Failed to update device' };
  }
}

export async function deleteDevice(id: string) {
  try {
    if (!id) {
      return { success: false, error: 'Device ID is required' };
    }

    await DeviceManager.deleteDevice(id);

    revalidatePath('/devices');
    return { success: true };
  } catch (error) {
    console.error('Failed to delete device:', error);
    return { success: false, error: 'Failed to delete device' };
  }
}
