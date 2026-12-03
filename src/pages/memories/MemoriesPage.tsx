import React, { useCallback, useEffect, useState } from 'react';
import { Calendar, Camera, MapPin, Pencil, Plus, Trash2, Upload } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { supabase } from '@/lib/supabase';
import {
  createMemory,
  deleteMemory,
  fetchMemories,
  getMemorySignedUrl,
  updateMemory,
  uploadMemoryPhoto,
  validateMemoryImage,
} from '@/services/memoriesService';
import { formatJakartaShortDate, getJakartaDateString } from '@/utils/date';
import { Avatar } from '@/components/common/Avatar';
import { EmptyState } from '@/components/common/EmptyState';
import { Modal } from '@/components/common/Modal';
import { CardSkeleton } from '@/components/common/Skeleton';
import type { MemoryItem } from '@/types/database';

export const MemoriesPage: React.FC = () => {
  const { user, couple, members } = useAuth();
  const { showToast } = useToast();

  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editingMemory, setEditingMemory] = useState<MemoryItem | null>(null);
  const [detailMemory, setDetailMemory] = useState<MemoryItem | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [memoryDate, setMemoryDate] = useState(getJakartaDateString());
  const [location, setLocation] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadMemories = useCallback(async () => {
    if (!couple?.id) return;
    try {
      const data = await fetchMemories(couple.id);
      setMemories(data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load memories.', {
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [couple?.id, showToast]);

  useEffect(() => {
    void loadMemories();
  }, [loadMemories]);

  useEffect(() => {
    if (!couple?.id) return;

    const channel = supabase
      .channel(`memories:${couple.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'memories',
          filter: `couple_id=eq.${couple.id}`,
        },
        async (payload) => {
          if (payload.eventType === 'INSERT') {
            const incoming = payload.new as MemoryItem;
            const signed_url = await getMemorySignedUrl(incoming.image_path);
            setMemories((prev) =>
              prev.some((m) => m.id === incoming.id)
                ? prev
                : [{ ...incoming, signed_url }, ...prev]
            );
          } else if (payload.eventType === 'UPDATE') {
            const updated = payload.new as MemoryItem;
            setMemories((prev) =>
              prev.map((m) => (m.id === updated.id ? { ...updated, signed_url: m.signed_url } : m))
            );
          } else if (payload.eventType === 'DELETE') {
            const old = payload.old as { id: string };
            setMemories((prev) => prev.filter((m) => m.id !== old.id));
            setDetailMemory((prev) => (prev?.id === old.id ? null : prev));
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [couple?.id]);

  const openCreateModal = () => {
    setEditingMemory(null);
    setTitle('');
    setDescription('');
    setMemoryDate(getJakartaDateString());
    setLocation('');
    setSelectedFile(null);
    setPreviewUrl(null);
    setFormOpen(true);
  };

  const openEditModal = (memory: MemoryItem) => {
    setEditingMemory(memory);
    setTitle(memory.title);
    setDescription(memory.description ?? '');
    setMemoryDate(memory.memory_date);
    setLocation(memory.location ?? '');
    setSelectedFile(null);
    setPreviewUrl(memory.signed_url ?? null);
    setDetailMemory(null);
    setFormOpen(true);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const error = validateMemoryImage(file);
    if (error) {
      showToast(error, { variant: 'error' });
      return;
    }
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couple?.id || !user?.id || !title.trim()) return;

    if (!editingMemory && !selectedFile) {
      showToast('Please choose a photo for this memory.', { variant: 'error' });
      return;
    }

    setSaving(true);
    try {
      if (editingMemory) {
        const updated = await updateMemory(editingMemory.id, {
          title: title.trim(),
          description: description.trim() || null,
          memory_date: memoryDate,
          location: location.trim() || null,
        });
        setMemories((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
        showToast('Memory updated.', { variant: 'success' });
      } else if (selectedFile) {
        const imagePath = await uploadMemoryPhoto(couple.id, user.id, selectedFile);
        const created = await createMemory({
          couple_id: couple.id,
          user_id: user.id,
          title: title.trim(),
          description,
          image_path: imagePath,
          memory_date: memoryDate,
          location,
        });
        setMemories((prev) => (prev.some((m) => m.id === created.id) ? prev : [created, ...prev]));
        showToast('Memory saved to your gallery!', { variant: 'success' });
      }
      setFormOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save memory.', {
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (memory: MemoryItem) => {
    try {
      await deleteMemory(memory);
      setMemories((prev) => prev.filter((m) => m.id !== memory.id));
      setDetailMemory(null);
      showToast('Memory removed.', { variant: 'info' });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to delete memory.', {
        variant: 'error',
      });
    }
  };

  const getCreator = (uid: string) => members.find((m) => m.user_id === uid)?.profile;

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-serif text-3xl text-ink">Our Memories</h1>
          <p className="text-sm text-ink-muted">
            A private photo keepsake stored securely for just the two of you.
          </p>
        </div>

        <button type="button" onClick={openCreateModal} className="btn-primary self-start">
          <Plus className="h-4 w-4" />
          Add Memory
        </button>
      </div>

      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : memories.length === 0 ? (
        <EmptyState
          icon={Camera}
          title="Your memory gallery is waiting"
          description="Upload your favorite photos, little dates, and quiet everyday moments to revisit anytime."
          action={
            <button type="button" onClick={openCreateModal} className="btn-primary text-xs">
              <Plus className="h-4 w-4" />
              Upload First Memory
            </button>
          }
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {memories.map((memory) => {
            const creator = getCreator(memory.user_id);
            return (
              <article
                key={memory.id}
                onClick={() => setDetailMemory(memory)}
                className="group surface-card cursor-pointer overflow-hidden transition-all hover:-translate-y-0.5 hover:shadow-card"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-muted">
                  {memory.signed_url ? (
                    <img
                      src={memory.signed_url}
                      alt={memory.title}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-ink-subtle">
                      <Camera className="h-6 w-6" />
                    </div>
                  )}
                </div>

                <div className="p-4 space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-ink-subtle">
                    <span>{formatJakartaShortDate(`${memory.memory_date}T12:00:00+07:00`)}</span>
                    {memory.location && (
                      <span className="inline-flex items-center gap-1 truncate max-w-[140px]">
                        <MapPin className="h-3 w-3 shrink-0" />
                        {memory.location}
                      </span>
                    )}
                  </div>

                  <h3 className="font-serif text-xl text-ink line-clamp-1">{memory.title}</h3>
                  {memory.description && (
                    <p className="text-xs leading-relaxed text-ink-muted line-clamp-2">
                      {memory.description}
                    </p>
                  )}

                  <div className="flex items-center gap-2 pt-1">
                    <Avatar name={creator?.full_name} url={creator?.avatar_url} size="xs" />
                    <span className="text-[11px] text-ink-subtle">
                      Added by {creator?.full_name.split(' ')[0] || 'Partner'}
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Detail Modal */}
      <Modal
        open={Boolean(detailMemory)}
        onClose={() => setDetailMemory(null)}
        title={detailMemory?.title || ''}
        maxWidth="xl"
      >
        {detailMemory && (
          <div className="space-y-4">
            <div className="overflow-hidden rounded-2xl bg-muted max-h-[60vh]">
              {detailMemory.signed_url && (
                <img
                  src={detailMemory.signed_url}
                  alt={detailMemory.title}
                  className="w-full max-h-[60vh] object-contain mx-auto"
                />
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs text-ink-muted">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-canvas px-3 py-1 border border-border">
                <Calendar className="h-3.5 w-3.5 text-terracotta" />
                {formatJakartaShortDate(`${detailMemory.memory_date}T12:00:00+07:00`)}
              </span>
              {detailMemory.location && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-canvas px-3 py-1 border border-border">
                  <MapPin className="h-3.5 w-3.5 text-sage-dark" />
                  {detailMemory.location}
                </span>
              )}
            </div>

            {detailMemory.description && (
              <p className="text-sm leading-relaxed text-ink">{detailMemory.description}</p>
            )}

            {detailMemory.user_id === user?.id && (
              <div className="flex justify-end gap-2 border-t border-border pt-3">
                <button
                  type="button"
                  onClick={() => openEditModal(detailMemory)}
                  className="btn-secondary text-xs"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit Memory
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(detailMemory)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blush-soft px-3.5 py-2 text-xs font-medium text-terracotta-dark hover:bg-blush"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Create / Edit Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingMemory ? 'Edit Memory' : 'Capture a Memory'}
        subtitle="Photos are stored in a private bucket accessible only to your couple workspace."
      >
        <form onSubmit={handleSave} className="space-y-4">
          {!editingMemory && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink">Photo</label>
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border bg-canvas p-5 text-center transition-colors hover:border-terracotta">
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt="Memory preview"
                    className="max-h-48 rounded-xl object-cover"
                  />
                ) : (
                  <>
                    <Upload className="mb-2 h-6 w-6 text-terracotta" />
                    <p className="text-xs font-medium text-ink">Click to select a photo</p>
                    <p className="mt-0.5 text-[11px] text-ink-subtle">
                      JPG, PNG, WebP, or GIF up to 5 MB
                    </p>
                  </>
                )}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink">Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Evening walk by the lake"
              className="input-field"
              required
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink">Date</label>
              <input
                type="date"
                value={memoryDate}
                onChange={(e) => setMemoryDate(e.target.value)}
                className="input-field"
                required
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink">
                Location (optional)
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Jakarta"
                className="input-field"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink">
              Story or caption (optional)
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Write what made this moment special..."
              className="input-field resize-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setFormOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Uploading...' : editingMemory ? 'Save Changes' : 'Save Memory'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
