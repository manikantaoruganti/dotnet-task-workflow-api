import { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import type { CreateTaskRequest } from '../types/task';

interface CreateTaskModalProps {
  open: boolean;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (request: CreateTaskRequest) => Promise<void>;
}

export function CreateTaskModal({ open, submitting, onClose, onSubmit }: CreateTaskModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setError('Title is required (1–200 characters).');
      return;
    }
    if (trimmed.length > 200) {
      setError('Title must be 200 characters or fewer.');
      return;
    }
    if (description.trim().length > 2000) {
      setError('Description must be 2000 characters or fewer.');
      return;
    }

    setError(null);
    try {
      await onSubmit({
        title: trimmed,
        description: description.trim() ? description.trim() : null,
      });
      setTitle('');
      setDescription('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create task.');
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-task-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-2xl border border-borderline bg-surface p-6 shadow-glow animate-slide-up">
        <div className="flex items-start justify-between gap-4 border-b border-borderline pb-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-primary">
              POST /api/tasks
            </p>
            <h2 id="create-task-title" className="mt-1 text-lg font-semibold text-white">
              Create Workflow Task
            </h2>
            <p className="mt-0.5 text-sm text-muted">
              New tasks always initialize with <code className="font-mono text-amber-300">Pending</code> status.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-muted transition hover:bg-white/5 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="task-title" className="text-sm font-medium text-white">
                Title <span className="text-danger">*</span>
              </label>
              <span className="font-mono text-[11px] text-muted">{title.trim().length}/200</span>
            </div>
            <input
              id="task-title"
              type="text"
              autoFocus
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Add pagination metadata to GET /api/tasks"
              className="w-full rounded-xl border border-borderline bg-canvas px-3.5 py-2.5 text-sm text-white placeholder:text-neutral-500 transition focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="task-description" className="text-sm font-medium text-white">
                Description <span className="text-xs font-normal text-muted">(optional)</span>
              </label>
              <span className="font-mono text-[11px] text-muted">
                {description.trim().length}/2000
              </span>
            </div>
            <textarea
              id="task-description"
              rows={4}
              maxLength={2000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Context, acceptance notes, or technical rationale..."
              className="w-full resize-none rounded-xl border border-borderline bg-canvas px-3.5 py-2.5 text-sm text-white placeholder:text-neutral-500 transition focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-danger/40 bg-danger/10 px-3.5 py-2.5 text-sm text-red-300"
            >
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-borderline bg-canvas px-4 py-2 text-sm font-medium text-muted transition hover:border-neutral-600 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#b096ff] disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              {submitting ? 'Creating...' : 'Create Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
