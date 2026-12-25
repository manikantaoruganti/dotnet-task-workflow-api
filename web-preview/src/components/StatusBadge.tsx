import { CheckCircle2, CircleDashed, Clock3 } from 'lucide-react';
import type { TaskStatus } from '../types/task';

interface StatusBadgeProps {
  status: TaskStatus;
  compact?: boolean;
}

const CONFIG: Record<
  TaskStatus,
  {
    label: string;
    classes: string;
    dot: string;
    Icon: typeof Clock3;
  }
> = {
  Pending: {
    label: 'Pending',
    classes: 'bg-warning/15 text-amber-300 border-warning/30',
    dot: 'bg-warning',
    Icon: Clock3,
  },
  InProgress: {
    label: 'InProgress',
    classes: 'bg-secondary/15 text-sky-300 border-secondary/30',
    dot: 'bg-secondary',
    Icon: CircleDashed,
  },
  Completed: {
    label: 'Completed',
    classes: 'bg-success/15 text-emerald-300 border-success/30',
    dot: 'bg-success',
    Icon: CheckCircle2,
  },
};

export function StatusBadge({ status, compact = false }: StatusBadgeProps) {
  const { label, classes, Icon } = CONFIG[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-mono font-medium tracking-tight ${classes} ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      }`}
    >
      <Icon className={compact ? 'h-3 w-3' : 'h-3.5 w-3.5'} aria-hidden="true" />
      {label}
    </span>
  );
}
