import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Lock, NotebookPen, Plus, Trash2, Users } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { supabase } from '@/lib/supabase';
import {
  createPersonalNote,
  createSharedNote,
  deletePersonalNote,
  deleteSharedNote,
  fetchPersonalNotes,
  fetchSharedNotes,
  updatePersonalNote,
  updateSharedNote,
} from '@/services/notesService';
import { Avatar } from '@/components/common/Avatar';
import { EmptyState } from '@/components/common/EmptyState';
import { formatJakartaDateTime } from '@/utils/date';
import type { PersonalNote, SharedNote } from '@/types/database';

type NoteTab = 'personal' | 'shared';

export const NotesPage: React.FC = () => {
  const { user, couple, members } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<NoteTab>('personal');
  const [personalNotes, setPersonalNotes] = useState<PersonalNote[]>([]);
  const [sharedNotes, setSharedNotes] = useState<SharedNote[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [loading, setLoading] = useState(true);

  const debounceRef = useRef<number | null>(null);
  const activeIdRef = useRef<string | null>(null);

  const loadAllNotes = useCallback(async () => {
    if (!user?.id || !couple?.id) return;
    try {
      const [pNotes, sNotes] = await Promise.all([
        fetchPersonalNotes(user.id),
        fetchSharedNotes(couple.id),
      ]);
      setPersonalNotes(pNotes);
      setSharedNotes(sNotes);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load notes.', {
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [user?.id, couple?.id, showToast]);

  useEffect(() => {
    void loadAllNotes();
  }, [loadAllNotes]);

  // Select first note on tab switch when none selected
  useEffect(() => {
    const list = tab === 'personal' ? personalNotes : sharedNotes;
    if (list.length > 0 && !list.some((n) => n.id === selectedId)) {
      const first = list[0];
      setSelectedId(first.id);
      activeIdRef.current = first.id;
      setDraftTitle(first.title);
      setDraftContent(first.content);
      setSaveState('idle');
    } else if (list.length === 0) {
      setSelectedId(null);
      activeIdRef.current = null;
      setDraftTitle('');
      setDraftContent('');
    }
  }, [tab, personalNotes, sharedNotes, selectedId]);

  // Realtime subscription for Shared Notes only
  useEffect(() => {
    if (!couple?.id) return;
    const channel = supabase
      .channel(`shared-notes:${couple.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'shared_notes',
          filter: `couple_id=eq.${couple.id}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const note = payload.new as SharedNote;
            setSharedNotes((prev) => (prev.some((n) => n.id === note.id) ? prev : [note, ...prev]));
          } else if (payload.eventType === 'UPDATE') {
            const note = payload.new as SharedNote;
            setSharedNotes((prev) => prev.map((n) => (n.id === note.id ? note : n)));
            if (activeIdRef.current === note.id && tab === 'shared' && saveState !== 'saving') {
              setDraftTitle(note.title);
              setDraftContent(note.content);
            }
          } else if (payload.eventType === 'DELETE') {
            const old = payload.old as { id: string };
            setSharedNotes((prev) => prev.filter((n) => n.id !== old.id));
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [couple?.id, tab, saveState]);

  const selectNote = (note: PersonalNote | SharedNote) => {
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    setSelectedId(note.id);
    activeIdRef.current = note.id;
    setDraftTitle(note.title);
    setDraftContent(note.content);
    setSaveState('idle');
  };

  const handleCreate = async () => {
    if (!user?.id || !couple?.id) return;
    try {
      if (tab === 'personal') {
        const created = await createPersonalNote(user.id, 'Untitled Personal Note', '');
        setPersonalNotes((prev) => [created, ...prev]);
        selectNote(created);
      } else {
        const created = await createSharedNote(couple.id, user.id, 'Untitled Shared Note', '');
        setSharedNotes((prev) => [created, ...prev]);
        selectNote(created);
      }
      showToast('Note created.', { variant: 'success' });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to create note.', {
        variant: 'error',
      });
    }
  };

  const handleDelete = async (id: string) => {
    try {
      if (tab === 'personal') {
        await deletePersonalNote(id);
        setPersonalNotes((prev) => prev.filter((n) => n.id !== id));
      } else {
        await deleteSharedNote(id);
        setSharedNotes((prev) => prev.filter((n) => n.id !== id));
      }
      if (selectedId === id) {
        setSelectedId(null);
        activeIdRef.current = null;
      }
      showToast('Note deleted.', { variant: 'info' });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to delete note.', {
        variant: 'error',
      });
    }
  };

  const scheduleAutosave = (nextTitle: string, nextContent: string) => {
    if (!selectedId) return;
    setSaveState('saving');
    if (debounceRef.current) window.clearTimeout(debounceRef.current);

    const targetId = selectedId;
    const currentTab = tab;

    debounceRef.current = window.setTimeout(async () => {
      try {
        if (currentTab === 'personal') {
          const updated = await updatePersonalNote(targetId, {
            title: nextTitle || 'Untitled Personal Note',
            content: nextContent,
          });
          setPersonalNotes((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
        } else {
          const updated = await updateSharedNote(targetId, {
            title: nextTitle || 'Untitled Shared Note',
            content: nextContent,
          });
          setSharedNotes((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
        }
        setSaveState('saved');
      } catch {
        setSaveState('idle');
        showToast('Autosave failed. Please check your connection.', { variant: 'error' });
      }
    }, 700);
  };

  const activeList = tab === 'personal' ? personalNotes : sharedNotes;
  const activeNote = activeList.find((n) => n.id === selectedId) || null;

  const getAuthor = (uid: string) => members.find((m) => m.user_id === uid)?.profile;

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-serif text-3xl text-ink">Notes</h1>
          <p className="text-sm text-ink-muted">
            Keep private reflections in Personal Notes or collaborate in Shared Notes.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-border bg-white p-1">
            <button
              type="button"
              onClick={() => {
                setTab('personal');
                setSelectedId(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                tab === 'personal'
                  ? 'bg-blush-soft text-terracotta-dark'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Lock className="h-3.5 w-3.5" />
              Personal Notes
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('shared');
                setSelectedId(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                tab === 'shared'
                  ? 'bg-sage-light/70 text-sage-dark'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              Shared Notes
            </button>
          </div>

          <button type="button" onClick={handleCreate} className="btn-primary px-3.5 py-2 text-xs">
            <Plus className="h-3.5 w-3.5" />
            New Note
          </button>
        </div>
      </div>

      {loading ? (
        <div className="surface-card h-96 animate-pulse bg-white/60" />
      ) : activeList.length === 0 ? (
        <EmptyState
          icon={NotebookPen}
          title={tab === 'personal' ? 'Your private journal is empty' : 'No shared notes yet'}
          description={
            tab === 'personal'
              ? 'Personal notes are strictly encrypted to your account—your partner cannot see them.'
              : 'Create a shared note for grocery lists, travel ideas, or weekend plans.'
          }
          action={
            <button type="button" onClick={handleCreate} className="btn-primary text-xs">
              <Plus className="h-4 w-4" />
              Create First Note
            </button>
          }
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Note List */}
          <div className="surface-card p-3 space-y-1.5 lg:col-span-4 max-h-[540px] overflow-y-auto">
            {activeList.map((note) => {
              const isSelected = note.id === selectedId;
              const author = 'couple_id' in note ? getAuthor(note.user_id) : null;
              return (
                <div
                  key={note.id}
                  onClick={() => selectNote(note)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') selectNote(note);
                  }}
                  className={`group flex cursor-pointer items-start justify-between gap-2 rounded-xl p-3 transition-colors ${
                    isSelected ? 'bg-blush-soft/70' : 'hover:bg-canvas'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">
                      {note.title || 'Untitled Note'}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-ink-muted">
                      {note.content || 'Empty note...'}
                    </p>
                    <div className="mt-1.5 flex items-center gap-2 text-[10px] text-ink-subtle">
                      {author && (
                        <span className="inline-flex items-center gap-1">
                          <Avatar name={author.full_name} url={author.avatar_url} size="xs" />
                          {author.full_name.split(' ')[0]}
                        </span>
                      )}
                      <span>{formatJakartaDateTime(note.updated_at)}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleDelete(note.id);
                    }}
                    className="rounded-lg p-1 text-ink-subtle opacity-100 hover:bg-white hover:text-terracotta-dark sm:opacity-0 sm:group-hover:opacity-100"
                    aria-label="Delete note"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Note Editor */}
          <div className="surface-card flex flex-col p-5 lg:col-span-8 min-h-[420px]">
            {activeNote ? (
              <>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                  <div className="flex items-center gap-2 text-xs text-ink-muted">
                    {tab === 'personal' ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-canvas px-2.5 py-0.5 text-[11px] font-medium text-ink">
                        <Lock className="h-3 w-3 text-terracotta" />
                        Private to you
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-sage-light/50 px-2.5 py-0.5 text-[11px] font-medium text-sage-dark">
                        <Users className="h-3 w-3" />
                        Shared with partner
                      </span>
                    )}
                    <span>Updated {formatJakartaDateTime(activeNote.updated_at)} WIB</span>
                  </div>

                  <span className="text-xs font-medium text-ink-subtle">
                    {saveState === 'saving'
                      ? 'Saving...'
                      : saveState === 'saved'
                      ? 'Saved ✓'
                      : 'Autosave enabled'}
                  </span>
                </div>

                <input
                  type="text"
                  value={draftTitle}
                  onChange={(e) => {
                    const next = e.target.value;
                    setDraftTitle(next);
                    scheduleAutosave(next, draftContent);
                  }}
                  placeholder="Note title..."
                  className="mb-3 border-0 bg-transparent font-serif text-2xl text-ink placeholder:text-ink-subtle focus:outline-none"
                />

                <textarea
                  value={draftContent}
                  onChange={(e) => {
                    const next = e.target.value;
                    setDraftContent(next);
                    scheduleAutosave(draftTitle, next);
                  }}
                  placeholder={
                    tab === 'personal'
                      ? 'Write your private thoughts here...'
                      : 'Write something together...'
                  }
                  className="min-h-[280px] flex-1 resize-none border-0 bg-transparent text-sm leading-relaxed text-ink placeholder:text-ink-subtle focus:outline-none"
                />
              </>
            ) : (
              <div className="flex flex-1 items-center justify-center text-sm text-ink-subtle">
                Select a note to start writing.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
