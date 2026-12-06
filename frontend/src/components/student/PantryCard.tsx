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
      className={`flex h-full flex-col justify-between p-4 sm:p-5 ${
        isSelected ? 'border-brand-orange-strong ring-2 ring-brand-orange-strong/20' : ''
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-orange-light text-brand-orange-hover">
              <Store className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="line-clamp-2 text-base font-bold leading-5 text-ink-primary">{pantry.name}</h3>
              <p className="mt-1 font-mono text-xs font-semibold text-ink-muted">{pantry.code}</p>
            </div>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1.5">
            <Badge variant={isOpen ? 'success' : pantry.status === 'maintenance' ? 'warning' : 'danger'}>
              {isOpen ? 'Open now' : pantry.status === 'maintenance' ? 'Restocking' : 'Closed'}
            </Badge>
            {isSelected && <Badge variant="orange">Selected</Badge>}
          </div>
        </div>

        <div className="mt-4 space-y-2 text-sm text-ink-secondary">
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
        <span className="min-w-0 text-xs font-medium text-ink-muted">
          Attendant: <span className="font-semibold text-ink-secondary">{pantry.attendantName}</span>
        </span>
        <Button
          size="sm"
          variant={isOpen ? 'primary' : 'outline'}
          disabled={!isOpen}
          aria-pressed={isSelected}
          onClick={() => onSelect(pantry)}
          leftIcon={<QrCode className="h-3.5 w-3.5" />}
        >
          {isOpen ? 'Browse Pantry' : 'Unavailable'}
        </Button>
      </div>
    </Card>
  );
};
