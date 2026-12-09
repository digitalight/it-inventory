// lib/device-management.ts
import { prisma } from './prisma';

export type DeviceStatus = 'Available' | 'In Use' | 'Repair' | 'Retired';

export class DeviceManager {
  /**
   * Get all device categories
   */
  static async getCategories() {
    return await prisma.deviceCategory.findMany({
      orderBy: { name: 'asc' },
      include: {
        _count: {
          select: { devices: true }
        }
      }
    });
  }

  /**
   * Get a single category by ID
   */
  static async getCategoryById(id: string) {
    return await prisma.deviceCategory.findUnique({
      where: { id },
      include: {
        _count: {
          select: { devices: true }
        }
      }
    });
  }

  /**
   * Create a new device category
   */
  static async createCategory(data: { name: string; description?: string }) {
    return await prisma.deviceCategory.create({
      data
    });
  }

  /**
   * Update an existing device category
   */
  static async updateCategory(
    id: string,
    data: { name?: string; description?: string }
  ) {
    return await prisma.deviceCategory.update({
      where: { id },
      data: {
        ...data,
        updatedAt: new Date()
      }
    });
  }

  /**
   * Delete a device category
   */
  static async deleteCategory(id: string) {
    return await prisma.deviceCategory.delete({
      where: { id }
    });
  }

  /**
   * Get all devices with category information
   */
  static async getDevices() {
    return await prisma.device.findMany({
      include: {
        category: true
      },
      orderBy: { createdAt: 'desc' }
    });
  }

  /**
   * Get a single device by ID
   */
  static async getDeviceById(id: string) {
    return await prisma.device.findUnique({
      where: { id },
      include: {
        category: true
      }
    });
  }

  /**
   * Create a new device
   */
  static async createDevice(data: {
    make: string;
    model: string;
    serialNumber: string;
    categoryId: string;
    status?: DeviceStatus;
    notes?: string;
  }) {
    return await prisma.device.create({
      data,
      include: { category: true }
    });
  }

  /**
   * Update an existing device
   */
  static async updateDevice(
    id: string,
    data: {
      make?: string;
      model?: string;
      serialNumber?: string;
      categoryId?: string;
      status?: DeviceStatus;
      notes?: string;
    }
  ) {
    return await prisma.device.update({
      where: { id },
      data: {
        ...data,
        updatedAt: new Date()
      },
      include: { category: true }
    });
  }

  /**
   * Delete a device
   */
  static async deleteDevice(id: string) {
    return await prisma.device.delete({
      where: { id }
    });
  }

  /**
   * Get dashboard stats for devices
   */
  static async getDeviceStats() {
    const [totalDevices, totalCategories, devices] = await Promise.all([
      prisma.device.count(),
      prisma.deviceCategory.count(),
      prisma.device.findMany({ select: { status: true } })
    ]);

    const availableCount = devices.filter(d => d.status === 'Available').length;
    const inUseCount = devices.filter(d => d.status === 'In Use').length;
    const repairCount = devices.filter(d => d.status === 'Repair').length;
    const retiredCount = devices.filter(d => d.status === 'Retired').length;

    return {
      totalDevices,
      totalCategories,
      availableCount,
      inUseCount,
      repairCount,
      retiredCount
    };
  }

  /**
   * Search devices by make, model, serial number or category
   */
  static async searchDevices(query: string) {
    return await prisma.device.findMany({
      where: {
        OR: [
          { make: { contains: query } },
          { model: { contains: query } },
          { serialNumber: { contains: query } },
          { notes: { contains: query } }
        ]
      },
      include: {
        category: true
      },
      orderBy: { createdAt: 'desc' }
    });
  }
}
