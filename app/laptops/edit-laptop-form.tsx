// app/laptops/edit-laptop-form.tsx
'use client';

import { updateLaptop } from './actions';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useFormStatus } from 'react-dom';
import { toast } from 'sonner';
import { useRef } from 'react';

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending ? 'Updating Laptop...' : 'Update Laptop'}
    </Button>
  );
}

type LaptopData = {
  id: string
  make: string
  model: string
  deviceName: string | null
  serialNumber: string
  status: string
  purchaseDate?: Date | string | null
  warrantyExpiry?: Date | string | null
  purchasePrice?: number | null
  assignedTo: {
    email: string
  } | null
}

// Format a date value for an <input type="date"> defaultValue (expects YYYY-MM-DD)
function toDateInputValue(value?: Date | string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().split('T')[0];
}

export default function EditLaptopForm({ 
  laptop, 
  onSuccess 
}: { 
  laptop: LaptopData
  onSuccess?: () => void 
}) {
  const formRef = useRef<HTMLFormElement>(null);

  const handleSubmit = async (formData: FormData) => {
    const result = await updateLaptop(formData);

    if (result?.error) {
      toast.error('Error: ' + result.error);
    } else {
      toast.success('Laptop updated successfully.');
      onSuccess?.();
    }
  };

  return (
    <form action={handleSubmit} ref={formRef} className="grid grid-cols-1 gap-4">
      <input type="hidden" name="id" value={laptop.id} />
      
      <div>
        <Label htmlFor="make">Make</Label>
        <Input id="make" name="make" required className="mt-1" defaultValue={laptop.make} />
      </div>
      <div>
        <Label htmlFor="model">Model</Label>
        <Input id="model" name="model" required className="mt-1" defaultValue={laptop.model} />
      </div>
      <div>
        <Label htmlFor="deviceName">Device Name (Optional)</Label>
        <Input 
          id="deviceName" 
          name="deviceName" 
          placeholder="e.g., John's Laptop, Meeting Room 1" 
          className="mt-1" 
          defaultValue={laptop.deviceName || ''} 
        />
      </div>
      <div>
        <Label htmlFor="serialNumber">Serial Number</Label>
        <Input id="serialNumber" name="serialNumber" required className="mt-1" defaultValue={laptop.serialNumber} />
      </div>
      <div>
        <Label htmlFor="status">Status</Label>
        <Select name="status" defaultValue={laptop.status}>
          <SelectTrigger className="w-full mt-1">
            <SelectValue placeholder="Select status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="Available">Available</SelectItem>
            <SelectItem value="Assigned">Assigned</SelectItem>
            <SelectItem value="In Repair">In Repair</SelectItem>
            <SelectItem value="Returned">Returned</SelectItem>
            <SelectItem value="Retired">Retired</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div>
        <Label htmlFor="assignedTo">Assigned To Email (Optional)</Label>
        <Input 
          id="assignedTo" 
          name="assignedTo" 
          type="email" 
          className="mt-1" 
          placeholder="staff.member@school.edu"
          defaultValue={laptop.assignedTo?.email || ''} 
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="purchaseDate">Purchase Date (Optional)</Label>
          <Input 
            id="purchaseDate" 
            name="purchaseDate" 
            type="date" 
            className="mt-1" 
            defaultValue={toDateInputValue(laptop.purchaseDate)} 
          />
        </div>
        <div>
          <Label htmlFor="warrantyExpiry">Warranty Expiry (Optional)</Label>
          <Input 
            id="warrantyExpiry" 
            name="warrantyExpiry" 
            type="date" 
            className="mt-1" 
            defaultValue={toDateInputValue(laptop.warrantyExpiry)} 
          />
        </div>
      </div>
      <div>
        <Label htmlFor="purchasePrice">Purchase Price (Optional)</Label>
        <Input 
          id="purchasePrice" 
          name="purchasePrice" 
          type="number" 
          step="0.01" 
          min="0" 
          className="mt-1" 
          placeholder="e.g., 899.99"
          defaultValue={laptop.purchasePrice ?? ''} 
        />
      </div>
      <SubmitButton />
    </form>
  );
}
