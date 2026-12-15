import React, { useEffect, useMemo, useState } from 'react';
import { BookHeart, Calendar, Plus, Send, Trash2, X } from 'lucide-react';
import {
  FamilyMember,
  FamilyMilestone,
  GuestbookEntry,
  MilestoneCategory,
} from '../types/family';
import { formatBirthDateFull } from '../utils/birthday';

interface TimelineGuestbookSectionProps {
  milestones: FamilyMilestone[];
  guestbook: GuestbookEntry[];
  members: FamilyMember[];
  currentUserName?: string;
  currentUserUid?: string;
  isOwner?: boolean;
  onAddMilestone: (milestone: FamilyMilestone) => void;
  onDeleteMilestone: (milestoneId: string) => void;
  onAddGuestbookEntry: (entry: GuestbookEntry) => void;
  onDeleteGuestbookEntry: (entryId: string) => void;
  onSelectMember: (member: FamilyMember) => void;
}

const CATEGORIES: MilestoneCategory[] = ['Graduation', 'Family', 'Gathering', 'Achievement'];

const OCCASIONS = [
  'Family Memory',
  'Birthday Wish',
  'Graduation Congrats',
  'Blessing / Note',
];

function getTodayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function TimelineGuestbookSection({
  milestones,
  guestbook,
  members,
  currentUserName,
  currentUserUid,
  isOwner,
  onAddMilestone,
  onDeleteMilestone,
  onAddGuestbookEntry,
  onDeleteGuestbookEntry,
  onSelectMember,
}: TimelineGuestbookSectionProps) {
  const [categoryFilter, setCategoryFilter] = useState<'All' | MilestoneCategory>('All');
  const [showMilestoneForm, setShowMilestoneForm] = useState(false);

  // Add Milestone Form State
  const [msTitle, setMsTitle] = useState('');
  const [msDate, setMsDate] = useState(getTodayIso);
  const [msCategory, setMsCategory] = useState<MilestoneCategory>('Family');
  const [msDescription, setMsDescription] = useState('');
  const [msMemberIds, setMsMemberIds] = useState<string[]>([]);
  const [confirmDeleteMsId, setConfirmDeleteMsId] = useState<string | null>(null);

  // Guestbook Form State
  const [authorName, setAuthorName] = useState(currentUserName ?? '');
  const [occasion, setOccasion] = useState(OCCASIONS[0]);
  const [targetMemberId, setTargetMemberId] = useState('');
  const [message, setMessage] = useState('');
  const [confirmDeleteGbId, setConfirmDeleteGbId] = useState<string | null>(null);

  useEffect(() => {
    if (currentUserName && !authorName.trim()) {
      setAuthorName(currentUserName);
    }
  }, [currentUserName, authorName]);

  const memberMap = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);

  const sortedMilestones = useMemo(() => {
    return [...milestones]
      .filter((m) => categoryFilter === 'All' || m.category === categoryFilter)
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [milestones, categoryFilter]);

  const sortedGuestbook = useMemo(() => {
    return [...guestbook].sort((a, b) => b.createdDate.localeCompare(a.createdDate));
  }, [guestbook]);

  const handleToggleMsMember = (id: string) => {
    setMsMemberIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleMilestoneSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!msTitle.trim()) return;

    onAddMilestone({
      id: `ms-${Date.now()}`,
      title: msTitle.trim(),
      date: msDate || getTodayIso(),
      category: msCategory,
      description: msDescription.trim(),
      memberIds: msMemberIds,
      createdBy: currentUserUid,
    });

    setMsTitle('');
    setMsDate(getTodayIso());
    setMsCategory('Family');
    setMsDescription('');
    setMsMemberIds([]);
    setShowMilestoneForm(false);
  };

  const handleGuestbookSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!authorName.trim() || !message.trim()) return;

    onAddGuestbookEntry({
      id: `gb-${Date.now()}`,
      authorName: authorName.trim(),
      occasion: occasion.trim() || 'Family Note',
      message: message.trim(),
      targetMemberId: targetMemberId || undefined,
      createdDate: getTodayIso(),
      createdBy: currentUserUid,
    });

    setMessage('');
    setTargetMemberId('');
  };

  const canDelete = (createdBy?: string) => {
    if (!createdBy || !currentUserUid) return true;
    return isOwner || createdBy === currentUserUid;
  };

  return (
    <section id="timeline" className="py-16 md:py-20 border-t border-[#E5E7EB]">
      <div className="max-w-[1280px] mx-auto px-6 md:px-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Left Column: Family Milestones Timeline */}
          <div className="lg:col-span-7">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
              <div>
                <p className="text-xs font-medium text-[#164E3F] tracking-wide mb-2">
                  History & Achievements
                </p>
                <h2 className="text-3xl md:text-4xl font-semibold tracking-tight text-[#111827] text-balance">
                  Family Timeline
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setShowMilestoneForm((v) => !v)}
                className="h-10 px-4 inline-flex items-center gap-2 text-sm font-medium bg-[#164E3F] text-white rounded-lg hover:bg-[#113D31] transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
              >
                {showMilestoneForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                <span>{showMilestoneForm ? 'Close Form' : 'Add Milestone'}</span>
              </button>
            </div>

            {/* Category Filter Tabs */}
            <div
              role="tablist"
              aria-label="Filter timeline by category"
              className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#ECEEF1] rounded-lg mb-6"
            >
              {(['All', ...CATEGORIES] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={categoryFilter === cat}
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    categoryFilter === cat
                      ? 'bg-white text-[#111827] shadow-sm'
                      : 'text-[#4B5563] hover:text-[#111827]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Inline Add Milestone Form */}
            {showMilestoneForm && (
              <form
                onSubmit={handleMilestoneSubmit}
                className="mb-6 bg-white border border-[#E5E7EB] rounded-2xl p-6 space-y-4"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="ms-title"
                      className="block text-xs font-medium text-[#374151] mb-1.5"
                    >
                      Milestone Title *
                    </label>
                    <input
                      id="ms-title"
                      type="text"
                      required
                      maxLength={120}
                      value={msTitle}
                      onChange={(e) => setMsTitle(e.target.value)}
                      placeholder="e.g. Family Homecoming Dinner"
                      className="w-full h-10 px-3 text-sm border border-[#D1D5DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E3F]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="ms-date"
                        className="block text-xs font-medium text-[#374151] mb-1.5"
                      >
                        Date *
                      </label>
                      <input
                        id="ms-date"
                        type="date"
                        required
                        value={msDate}
                        onChange={(e) => setMsDate(e.target.value)}
                        className="w-full h-10 px-3 text-sm border border-[#D1D5DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E3F] tabular-nums"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="ms-cat"
                        className="block text-xs font-medium text-[#374151] mb-1.5"
                      >
                        Category
                      </label>
                      <select
                        id="ms-cat"
                        value={msCategory}
                        onChange={(e) => setMsCategory(e.target.value as MilestoneCategory)}
                        className="w-full h-10 px-2.5 text-sm bg-white border border-[#D1D5DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E3F]"
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="ms-desc"
                    className="block text-xs font-medium text-[#374151] mb-1.5"
                  >
                    Story / Details
                  </label>
                  <textarea
                    id="ms-desc"
                    rows={2}
                    maxLength={400}
                    value={msDescription}
                    onChange={(e) => setMsDescription(e.target.value)}
                    placeholder="Share why this moment matters to the family..."
                    className="w-full p-3 text-sm border border-[#D1D5DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E3F]"
                  />
                </div>

                {members.length > 0 && (
                  <div>
                    <p className="text-xs font-medium text-[#374151] mb-2">
                      People Involved (Optional)
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {members.map((m) => {
                        const selected = msMemberIds.includes(m.id);
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => handleToggleMsMember(m.id)}
                            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                              selected
                                ? 'bg-[#164E3F] text-white border-[#164E3F]'
                                : 'bg-[#F8F9FA] text-[#374151] border-[#E5E7EB] hover:bg-[#ECEEF1]'
                            }`}
                          >
                            {m.name.split(' ')[0]}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowMilestoneForm(false)}
                    className="h-9 px-3.5 text-xs font-medium border border-[#D1D5DB] text-[#374151] rounded-lg hover:bg-[#F3F4F6]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="h-9 px-4 text-xs font-medium bg-[#164E3F] text-white rounded-lg hover:bg-[#113D31] transition-colors"
                  >
                    Save Milestone
                  </button>
                </div>
              </form>
            )}

            {/* Chronological Timeline List */}
            {sortedMilestones.length > 0 ? (
              <div className="bg-white border border-[#E5E7EB] rounded-2xl divide-y divide-[#E5E7EB]">
                {sortedMilestones.map((item) => {
                  const year = item.date.slice(0, 4);
                  const taggedMembers = item.memberIds
                    .map((id) => memberMap.get(id))
                    .filter((m): m is FamilyMember => Boolean(m));

                  return (
                    <article key={item.id} className="p-6 flex flex-col sm:flex-row gap-4 sm:gap-6">
                      <div className="sm:w-28 shrink-0">
                        <p className="font-display text-2xl font-semibold text-[#164E3F] tabular-nums">
                          {year}
                        </p>
                        <p className="text-xs text-[#6B7280] mt-0.5 tabular-nums flex items-center gap-1">
                          <Calendar className="w-3 h-3 shrink-0" />
                          <span>{formatBirthDateFull(item.date)}</span>
                        </p>
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-xs font-medium text-[#6B7280]">
                              {item.category}
                              {taggedMembers.length > 0 && (
                                <>
                                  <span aria-hidden="true"> · </span>
                                  {taggedMembers.map((m, idx) => (
                                    <span key={m.id}>
                                      {idx > 0 && ', '}
                                      <button
                                        type="button"
                                        onClick={() => onSelectMember(m)}
                                        className="text-[#164E3F] hover:underline font-medium"
                                      >
                                        {m.name.split(' ')[0]}
                                      </button>
                                    </span>
                                  ))}
                                </>
                              )}
                            </p>
                            <h3 className="text-lg font-semibold text-[#111827] mt-1">
                              {item.title}
                            </h3>
                          </div>

                          {canDelete(item.createdBy) && (
                            <div className="shrink-0">
                              {confirmDeleteMsId === item.id ? (
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onDeleteMilestone(item.id);
                                      setConfirmDeleteMsId(null);
                                    }}
                                    className="px-2.5 py-1 text-xs font-medium bg-[#B91C1C] text-white rounded-md"
                                  >
                                    Remove
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteMsId(null)}
                                    className="text-xs text-[#6B7280]"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteMsId(item.id)}
                                  aria-label={`Remove milestone ${item.title}`}
                                  className="p-1.5 text-[#9CA3AF] hover:text-[#991B1B] rounded-md transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        {item.description && (
                          <p className="text-sm text-[#374151] leading-relaxed mt-2">
                            {item.description}
                          </p>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="bg-white border border-[#E5E7EB] rounded-2xl p-10 text-center">
                <p className="text-base font-medium text-[#111827]">
                  No milestones in this category yet.
                </p>
                <p className="text-sm text-[#6B7280] mt-1">
                  Add a graduation, anniversary, or family memory to start this chapter.
                </p>
              </div>
            )}
          </div>

          {/* Right Column: Family Guestbook & Wishes */}
          <div className="lg:col-span-5">
            <div className="mb-6">
              <p className="text-xs font-medium text-[#164E3F] tracking-wide mb-2">
                Notes & Wishes
              </p>
              <h2 className="text-3xl font-semibold tracking-tight text-[#111827] text-balance">
                Family Guestbook
              </h2>
            </div>

            <div className="bg-white border border-[#E5E7EB] rounded-2xl overflow-hidden">
              {/* Guestbook Composer */}
              <form onSubmit={handleGuestbookSubmit} className="p-6 space-y-4 border-b border-[#E5E7EB]">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="gb-author"
                      className="block text-xs font-medium text-[#374151] mb-1.5"
                    >
                      Your Name *
                    </label>
                    <input
                      id="gb-author"
                      type="text"
                      required
                      maxLength={80}
                      value={authorName}
                      onChange={(e) => setAuthorName(e.target.value)}
                      placeholder="e.g. Violet Imali"
                      className="w-full h-10 px-3 text-sm border border-[#D1D5DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E3F]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="gb-occasion"
                      className="block text-xs font-medium text-[#374151] mb-1.5"
                    >
                      Occasion
                    </label>
                    <select
                      id="gb-occasion"
                      value={occasion}
                      onChange={(e) => setOccasion(e.target.value)}
                      className="w-full h-10 px-2.5 text-sm bg-white border border-[#D1D5DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E3F]"
                    >
                      {OCCASIONS.map((occ) => (
                        <option key={occ} value={occ}>
                          {occ}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="gb-target"
                    className="block text-xs font-medium text-[#374151] mb-1.5"
                  >
                    For (Optional)
                  </label>
                  <select
                    id="gb-target"
                    value={targetMemberId}
                    onChange={(e) => setTargetMemberId(e.target.value)}
                    className="w-full h-10 px-3 text-sm bg-white border border-[#D1D5DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E3F]"
                  >
                    <option value="">Whole Family</option>
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="gb-message"
                    className="block text-xs font-medium text-[#374151] mb-1.5"
                  >
                    Message or Wish *
                  </label>
                  <textarea
                    id="gb-message"
                    rows={3}
                    required
                    maxLength={500}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Write a birthday wish, graduation note, or cherished memory..."
                    className="w-full p-3 text-sm border border-[#D1D5DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E3F]"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full h-10 px-4 inline-flex items-center justify-center gap-2 text-sm font-medium bg-[#164E3F] text-white rounded-lg hover:bg-[#113D31] transition-colors"
                >
                  <Send className="w-4 h-4" />
                  <span>Post to Guestbook</span>
                </button>
              </form>

              {/* Posted Guestbook Notes */}
              {sortedGuestbook.length > 0 ? (
                <div className="divide-y divide-[#E5E7EB] max-h-[520px] overflow-y-auto">
                  {sortedGuestbook.map((entry) => {
                    const recipient = entry.targetMemberId
                      ? memberMap.get(entry.targetMemberId)
                      : undefined;

                    return (
                      <article key={entry.id} className="p-5 md:px-6 space-y-2">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#111827] truncate">
                              {entry.authorName}
                            </p>
                            <p className="text-xs text-[#6B7280] mt-0.5 tabular-nums">
                              {entry.occasion}
                              {recipient && (
                                <>
                                  <span aria-hidden="true"> · </span>
                                  <span>
                                    For{' '}
                                    <button
                                      type="button"
                                      onClick={() => onSelectMember(recipient)}
                                      className="text-[#164E3F] hover:underline font-medium"
                                    >
                                      {recipient.name.split(' ')[0]}
                                    </button>
                                  </span>
                                </>
                              )}
                              <span aria-hidden="true"> · </span>
                              <span>{formatBirthDateFull(entry.createdDate)}</span>
                            </p>
                          </div>

                          {canDelete(entry.createdBy) && (
                            <div className="shrink-0">
                              {confirmDeleteGbId === entry.id ? (
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onDeleteGuestbookEntry(entry.id);
                                      setConfirmDeleteGbId(null);
                                    }}
                                    className="px-2 py-1 text-xs font-medium bg-[#B91C1C] text-white rounded-md"
                                  >
                                    Remove
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteGbId(null)}
                                    className="text-xs text-[#6B7280]"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteGbId(entry.id)}
                                  aria-label={`Remove guestbook note by ${entry.authorName}`}
                                  className="p-1.5 text-[#9CA3AF] hover:text-[#991B1B] rounded-md transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        <p className="text-sm text-[#374151] leading-relaxed">{entry.message}</p>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="p-8 text-center">
                  <div className="w-10 h-10 rounded-full bg-[#F3F4F6] text-[#164E3F] flex items-center justify-center mx-auto mb-3">
                    <BookHeart className="w-5 h-5" />
                  </div>
                  <p className="text-sm font-medium text-[#111827]">
                    No guestbook notes posted yet
                  </p>
                  <p className="text-xs text-[#6B7280] mt-1">
                    Leave the first birthday wish, graduation note, or family blessing above.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
