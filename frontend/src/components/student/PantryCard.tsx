import React from 'react';
import { Clock, MapPin, QrCode, Store } from 'lucide-react';
import { Pantry } from '@/types';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';

interface PantryCardProps {
  pantry: Pantry;
  isSelected?: boolean;
  onSelect: (pantry: Pantry) => void;
}

export const PantryCard: React.FC<PantryCardProps> = ({
  pantry,
  isSelected = false,
  onSelect,
}) => {
  const isOpen = pantry.status === 'open';

  return (
    <Card
      hover={isOpen}
      className={`flex flex-col justify-between p-5 ${
        isSelected ? 'border-brand-orange ring-2 ring-brand-orange/20' : ''
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-orange-light text-brand-orange-hover">
              <Store className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-ink-primary">{pantry.name}</h3>
              <p className="font-mono text-[11px] font-semibold text-ink-muted">{pantry.code}</p>
            </div>
          </div>
          <Badge variant={isOpen ? 'success' : pantry.status === 'maintenance' ? 'warning' : 'danger'}>
            {isOpen ? 'Open' : pantry.status === 'maintenance' ? 'Restocking' : 'Closed'}
          </Badge>
        </div>

        <div className="mt-4 space-y-1.5 text-xs text-ink-secondary">
          <p className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
            <span>{pantry.location}</span>
          </p>
          <p className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
            <span>
              {pantry.operatingHours} • {pantry.distanceLabel}
            </span>
          </p>
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-surface-border pt-3.5">
        <span className="text-[11px] font-medium text-ink-muted">
          Attendant: {pantry.attendantName}
        </span>
        <Button
          size="sm"
          variant={isOpen ? 'primary' : 'outline'}
          disabled={!isOpen}
          onClick={() => onSelect(pantry)}
          leftIcon={<QrCode className="h-3.5 w-3.5" />}
        >
          {isOpen ? 'Browse Pantry' : 'Unavailable'}
        </Button>
      </div>
    </Card>
  );
};
