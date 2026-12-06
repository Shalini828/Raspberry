import React, { useEffect, useState } from 'react';
import { UNIVERSITIES } from '@/data/mockData';
import { Pantry, PantryStatus } from '@/types';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { Modal } from '@/components/common/Modal';
import { Select } from '@/components/common/Select';

interface PantryFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingPantry: Pantry | null;
  onSave: (data: Omit<Pantry, 'id' | 'qrValue'>) => void;
}

export const PantryFormModal: React.FC<PantryFormModalProps> = ({
  isOpen,
  onClose,
  editingPantry,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [universityId, setUniversityId] = useState(UNIVERSITIES[0].id);
  const [hostelId, setHostelId] = useState('');
  const [location, setLocation] = useState('');
  const [operatingHours, setOperatingHours] = useState('7:00 AM – 2:30 AM');
  const [status, setStatus] = useState<PantryStatus>('open');
  const [attendantName, setAttendantName] = useState('');
  const [distanceLabel, setDistanceLabel] = useState('3 min walk');

  useEffect(() => {
    if (editingPantry) {
      setName(editingPantry.name);
      setCode(editingPantry.code);
      setUniversityId(editingPantry.universityId);
      setHostelId(editingPantry.hostelId || '');
      setLocation(editingPantry.location);
      setOperatingHours(editingPantry.operatingHours);
      setStatus(editingPantry.status);
      setAttendantName(editingPantry.attendantName);
      setDistanceLabel(editingPantry.distanceLabel);
    } else {
      setName('');
      setCode(`GBU-NEW-${Math.floor(10 + Math.random() * 89)}`);
      setUniversityId(UNIVERSITIES[0].id);
      setHostelId('');
      setLocation('');
      setOperatingHours('7:00 AM – 2:30 AM');
      setStatus('open');
      setAttendantName('Assigned Attendant');
      setDistanceLabel('3 min walk');
    }
  }, [editingPantry, isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      name: name.trim(),
      code: code.trim().toUpperCase(),
      universityId,
      hostelId: hostelId || undefined,
      location: location.trim(),
      operatingHours: operatingHours.trim(),
      status,
      attendantName: attendantName.trim() || 'Counter Attendant',
      distanceLabel: distanceLabel.trim() || 'On Campus',
    });
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingPantry ? 'Edit Campus Pantry' : 'Add New Campus Pantry'}
      subtitle="Manage pantry location, operating hours, and QR identifier"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Pantry Name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Kabir Hostel Pantry"
          />
          <Input
            label="Pantry QR Code ID"
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="University"
            value={universityId}
            onChange={(e) => { setUniversityId(e.target.value); setHostelId(''); }}
            options={UNIVERSITIES.map((u) => ({ value: u.id, label: u.name }))}
          />
          <Select
            label="Hostel / Campus Area"
            value={hostelId}
            onChange={(e) => setHostelId(e.target.value)}
            options={[
              { value: '', label: 'Campus location (no hostel)' },
              ...(UNIVERSITIES.find((u) => u.id === universityId)?.hostels || []).map((hostel) => ({ value: hostel.id, label: hostel.name })),
            ]}
          />
          <Select
            label="Operational Status"
            value={status}
            onChange={(e) => setStatus(e.target.value as PantryStatus)}
            options={[
              { value: 'open', label: 'Open' },
              { value: 'closed', label: 'Closed' },
              { value: 'maintenance', label: 'Maintenance / Restocking' },
            ]}
          />
        </div>

        <Input
          label="Location"
          required
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="Ground Floor Lobby, Block C"
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Operating Hours"
            required
            value={operatingHours}
            onChange={(e) => setOperatingHours(e.target.value)}
          />
          <Input
            label="Attendant Name"
            value={attendantName}
            onChange={(e) => setAttendantName(e.target.value)}
          />
        </div>

        <div className="flex justify-end gap-2.5 border-t border-surface-border pt-4">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">
            {editingPantry ? 'Update Pantry' : 'Create Pantry'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
