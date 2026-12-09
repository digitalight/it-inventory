// app/devices/page.tsx
import { DevicesTable } from "./devices-table";
import { getCategories, getDevices, getDeviceStats } from "./actions";
import { AddDeviceModal } from "@/components/add-device-modal";
import { AddDeviceCategoryModal } from "@/components/add-device-category-modal";
import { EditDeviceCategoryModal } from "@/components/edit-device-category-modal";
import { DeleteDeviceCategoryModal } from "@/components/delete-device-category-modal";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MonitorSmartphone, CheckCircle2, Wrench, Archive, Layers, Plus, Edit } from "lucide-react";
import { requireAuth } from '@/lib/auth-simple';

export default async function DevicesPage() {
  await requireAuth(); // Protect this page

  const [devices, categories, stats] = await Promise.all([
    getDevices(),
    getCategories(),
    getDeviceStats()
  ]);

  return (
    <div className="container mx-auto py-10">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-4xl font-extrabold text-gray-900">Other Devices</h1>
          <p className="text-gray-600 mt-2">Manage webcams, tablets, and other IT devices</p>
        </div>
        <AddDeviceModal categories={categories} />
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6 mb-8">
        <Card className="border-blue-200 bg-blue-50">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Devices</CardTitle>
            <MonitorSmartphone className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-900">{stats.totalDevices}</div>
            <p className="text-xs text-blue-600">All tracked devices</p>
          </CardContent>
        </Card>

        <Card className="border-green-200 bg-green-50">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Available</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-900">{stats.availableCount}</div>
            <p className="text-xs text-green-600">Ready for use</p>
          </CardContent>
        </Card>

        <Card className="border-indigo-200 bg-indigo-50">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">In Use</CardTitle>
            <MonitorSmartphone className="h-4 w-4 text-indigo-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-indigo-900">{stats.inUseCount}</div>
            <p className="text-xs text-indigo-600">Currently deployed</p>
          </CardContent>
        </Card>

        <Card className="border-orange-200 bg-orange-50">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">In Repair</CardTitle>
            <Wrench className="h-4 w-4 text-orange-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-900">{stats.repairCount}</div>
            <p className="text-xs text-orange-600">Being repaired</p>
          </CardContent>
        </Card>

        <Card className="border-gray-200 bg-gray-50">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Retired</CardTitle>
            <Archive className="h-4 w-4 text-gray-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-gray-900">{stats.retiredCount}</div>
            <p className="text-xs text-gray-600">No longer in service</p>
          </CardContent>
        </Card>
      </div>

      {/* Main Content - Full Width */}
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>All Devices</CardTitle>
            <CardDescription>
              Manage your inventory of webcams, tablets, and other devices.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <DevicesTable devices={devices} categories={categories} />
          </CardContent>
        </Card>

        {/* Categories Overview */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="h-5 w-5 text-blue-500" />
                <CardTitle>Categories</CardTitle>
              </div>
              <AddDeviceCategoryModal
                triggerButton={
                  <Button size="sm" variant="outline">
                    <Plus className="mr-2 h-4 w-4" />
                    Add Category
                  </Button>
                }
              />
            </div>
            <CardDescription>
              Device categories like Webcam, Tablet, Monitor, etc.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {categories.length === 0 && (
                <p className="text-sm text-gray-500 text-center py-4">
                  No categories yet. Add one to start inventorying devices.
                </p>
              )}
              {categories.map((category) => (
                <div key={category.id} className="flex items-center justify-between p-2 rounded-lg hover:bg-gray-50">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium">{category.name}</span>
                    <Badge variant="outline" className="text-xs">
                      {category._count.devices}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    <EditDeviceCategoryModal
                      category={category}
                      triggerButton={
                        <Button variant="ghost" size="sm">
                          <Edit className="h-4 w-4" />
                        </Button>
                      }
                    />
                    <DeleteDeviceCategoryModal
                      category={category}
                    />
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
