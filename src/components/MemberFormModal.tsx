import React, { useEffect, useState } from 'react';
import { Upload, X } from 'lucide-react';
import { FamilyMember, MonogramTone } from '../types/family';
import { resizeImageFileToDataUrl } from '../utils/imageUpload';
import { MemberAvatar } from './MemberAvatar';

interface MemberFormModalProps {
  isOpen: boolean;
  editingMember: FamilyMember | null;
  allMembers: FamilyMember[];
  prefillParentIds?: string[];
  prefillGeneration?: 1 | 2 | 3 | 4;
  onClose: () => void;
  onSave: (member: FamilyMember) => void;
}

const TONES: { value: MonogramTone; label: string }[] = [
  { value: 'pine', label: 'Forest Pine' },
  { value: 'slate', label: 'Charcoal Slate' },
  { value: 'amber', label: 'Warm Amber' },
  { value: 'plum', label: 'Deep Plum' },
  { value: 'ocean', label: 'Coastal Blue' },
];

export function MemberFormModal({
  isOpen,
  editingMember,
  allMembers,
  prefillParentIds,
  prefillGeneration,
  onClose,
  onSave,
}: MemberFormModalProps) {
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [generation, setGeneration] = useState<1 | 2 | 3 | 4>(2);
  const [birthDate, setBirthDate] = useState('1990-01-01');
  const [location, setLocation] = useState('');
  const [bio, setBio] = useState('');
  const [favoriteMemory, setFavoriteMemory] = useState('');
  const [education, setEducation] = useState('');
  const [graduationTitle, setGraduationTitle] = useState('');
  const [graduationDate, setGraduationDate] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [monogramTone, setMonogramTone] = useState<MonogramTone>('pine');
  const [spouseId, setSpouseId] = useState('');
  const [parent1Id, setParent1Id] = useState('');
  const [parent2Id, setParent2Id] = useState('');
  const [uploadError, setUploadError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setUploadError('');
    if (editingMember) {
      setName(editingMember.name);
      setRole(editingMember.role);
      setGeneration(editingMember.generation);
      setBirthDate(editingMember.birthDate);
      setLocation(editingMember.location);
      setBio(editingMember.bio);
      setFavoriteMemory(editingMember.favoriteMemory);
      setEducation(editingMember.education ?? '');
      setGraduationTitle(editingMember.graduationTitle ?? '');
      setGraduationDate(editingMember.graduationDate ?? '');
      setAvatarUrl(editingMember.avatarUrl ?? '');
      setMonogramTone(editingMember.monogramTone);
      setSpouseId(editingMember.spouseId ?? '');
      setParent1Id(editingMember.parentIds[0] ?? '');
      setParent2Id(editingMember.parentIds[1] ?? '');
    } else {
      setName('');
      setRole('Family Member');
      setGeneration(prefillGeneration ?? 2);
      setBirthDate('1995-05-15');
      setLocation('');
      setBio('');
      setFavoriteMemory('');
      setEducation('');
      setGraduationTitle('');
      setGraduationDate('');
      setAvatarUrl('');
      setMonogramTone('pine');
      setSpouseId('');
      setParent1Id(prefillParentIds?.[0] ?? '');
      setParent2Id(prefillParentIds?.[1] ?? '');
    }
  }, [isOpen, editingMember, prefillParentIds, prefillGeneration]);

  if (!isOpen) return null;

  const candidateRelatives = allMembers.filter((m) => m.id !== editingMember?.id);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploadError('');
      const resized = await resizeImageFileToDataUrl(file, 640);
      setAvatarUrl(resized);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to load photo.');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const parentIds = Array.from(new Set([parent1Id, parent2Id].filter(Boolean)));
    const newMember: FamilyMember = {
      id: editingMember?.id ?? `member-${Date.now()}`,
      name: name.trim(),
      role: role.trim() || 'Family Member',
      generation,
      birthDate,
      location: location.trim() || 'Hometown',
      bio: bio.trim() || 'A cherished member of our family.',
      favoriteMemory: favoriteMemory.trim(),
      education: education.trim() || undefined,
      graduationTitle: graduationTitle.trim() || undefined,
      graduationDate: graduationDate.trim() || undefined,
      avatarUrl: avatarUrl.trim() || undefined,
      monogramTone,
      spouseId: spouseId || undefined,
      parentIds,
    };

    onSave(newMember);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={editingMember ? 'Edit family member' : 'Add family member'}
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white rounded-2xl border border-[#E5E7EB] shadow-xl p-6 md:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-5 border-b border-[#E5E7EB]">
          <div>
            <h2 className="text-2xl font-semibold text-[#111827]">
              {editingMember ? `Edit ${editingMember.name}` : 'Add Family Member'}
            </h2>
            <p className="text-xs text-[#6B7280] mt-1">
              Updates appear immediately in the tree, directory, and birthday calendar.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close form"
            className="w-10 h-10 flex items-center justify-center rounded-lg text-[#6B7280] hover:bg-[#F3F4F6]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="pt-6 space-y-5">
          {/* Portrait upload + Monogram preview */}
          <div className="flex flex-wrap items-center gap-4 p-4 bg-[#F8F9FA] border border-[#E5E7EB] rounded-xl">
            <MemberAvatar
              name={name || 'New Member'}
              avatarUrl={avatarUrl || undefined}
              tone={monogramTone}
              size="lg"
            />
            <div className="flex-1 min-w-[200px] space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <label className="h-9 px-3 inline-flex items-center gap-1.5 text-xs font-medium bg-white border border-[#D1D5DB] text-[#111827] rounded-lg hover:bg-[#F3F4F6] cursor-pointer transition-colors">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Portrait</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="sr-only"
                  />
                </label>
                {avatarUrl && (
                  <button
                    type="button"
                    onClick={() => setAvatarUrl('')}
                    className="h-9 px-3 text-xs font-medium text-[#6B7280] hover:text-[#111827]"
                  >
                    Use Monogram
                  </button>
                )}
              </div>
              {uploadError && <p className="text-xs text-[#B91C1C]">{uploadError}</p>}
              <p className="text-xs text-[#6B7280]">
                Optional portrait photo, or pick a monogram tone below.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="m-name" className="block text-xs font-medium text-[#374151] mb-1.5">
                Full Name *
              </label>
              <input
                id="m-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Samuel Isambe"
                className="w-full h-10 px-3 text-sm border border-[#D1D5DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E3F]"
              />
            </div>

            <div>
              <label htmlFor="m-role" className="block text-xs font-medium text-[#374151] mb-1.5">
                Family Role
              </label>
              <input
                id="m-role"
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="e.g. Cousin, Aunt, Grandmother"
                className="w-full h-10 px-3 text-sm border border-[#D1D5DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E3F]"
              />
            </div>

            <div>
              <label htmlFor="m-birth" className="block text-xs font-medium text-[#374151] mb-1.5">
                Birth Date *
              </label>
              <input
                id="m-birth"
                type="date"
                required
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                className="w-full h-10 px-3 text-sm border border-[#D1D5DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E3F] tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="m-loc" className="block text-xs font-medium text-[#374151] mb-1.5">
                City / Location
              </label>
              <input
                id="m-loc"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Seattle, Washington"
                className="w-full h-10 px-3 text-sm border border-[#D1D5DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E3F]"
              />
            </div>

            <div>
              <label htmlFor="m-gen" className="block text-xs font-medium text-[#374151] mb-1.5">
                Generation
              </label>
              <select
                id="m-gen"
                value={generation}
                onChange={(e) => setGeneration(Number(e.target.value) as 1 | 2 | 3 | 4)}
                className="w-full h-10 px-3 text-sm bg-white border border-[#D1D5DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E3F]"
              >
                <option value={1}>Generation 1 (Grandparents)</option>
                <option value={2}>Generation 2 (Parents / Aunts & Uncles)</option>
                <option value={3}>Generation 3 (Children / Cousins)</option>
                <option value={4}>Generation 4 (Great-Grandchildren)</option>
              </select>
            </div>

            <div>
              <label htmlFor="m-tone" className="block text-xs font-medium text-[#374151] mb-1.5">
                Monogram Color
              </label>
              <select
                id="m-tone"
                value={monogramTone}
                onChange={(e) => setMonogramTone(e.target.value as MonogramTone)}
                className="w-full h-10 px-3 text-sm bg-white border border-[#D1D5DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E3F]"
              >
                {TONES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Tree Connections */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-[#E5E7EB]">
            <div>
              <label htmlFor="m-spouse" className="block text-xs font-medium text-[#374151] mb-1.5">
                Partner / Spouse
              </label>
              <select
                id="m-spouse"
                value={spouseId}
                onChange={(e) => setSpouseId(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-white border border-[#D1D5DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E3F]"
              >
                <option value="">None</option>
                {candidateRelatives.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="m-p1" className="block text-xs font-medium text-[#374151] mb-1.5">
                Parent 1
              </label>
              <select
                id="m-p1"
                value={parent1Id}
                onChange={(e) => setParent1Id(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-white border border-[#D1D5DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E3F]"
              >
                <option value="">None</option>
                {candidateRelatives.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="m-p2" className="block text-xs font-medium text-[#374151] mb-1.5">
                Parent 2
              </label>
              <select
                id="m-p2"
                value={parent2Id}
                onChange={(e) => setParent2Id(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-white border border-[#D1D5DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E3F]"
              >
                <option value="">None</option>
                {candidateRelatives
                  .filter((m) => m.id !== parent1Id)
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="m-bio" className="block text-xs font-medium text-[#374151] mb-1.5">
              Short Bio
            </label>
            <textarea
              id="m-bio"
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Share what they love doing, their work, or hobbies..."
              className="w-full p-3 text-sm border border-[#D1D5DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E3F]"
            />
          </div>

          <div>
            <label htmlFor="m-memory" className="block text-xs font-medium text-[#374151] mb-1.5">
              Favorite Family Memory
            </label>
            <input
              id="m-memory"
              type="text"
              value={favoriteMemory}
              onChange={(e) => setFavoriteMemory(e.target.value)}
              placeholder="e.g. Weekend family dinners at home"
              className="w-full h-10 px-3 text-sm border border-[#D1D5DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E3F]"
            />
          </div>

          {/* Education & Graduation Milestone */}
          <div className="pt-2 border-t border-[#E5E7EB] space-y-4">
            <div>
              <label htmlFor="m-education" className="block text-xs font-medium text-[#374151] mb-1.5">
                Education & Achievements (Optional)
              </label>
              <input
                id="m-education"
                type="text"
                value={education}
                onChange={(e) => setEducation(e.target.value)}
                placeholder="e.g. Diploma in Business and IT · Graduated 2018"
                className="w-full h-10 px-3 text-sm border border-[#D1D5DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E3F]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="m-grad-title" className="block text-xs font-medium text-[#374151] mb-1.5">
                  Upcoming Graduation Celebration
                </label>
                <input
                  id="m-grad-title"
                  type="text"
                  value={graduationTitle}
                  onChange={(e) => setGraduationTitle(e.target.value)}
                  placeholder="e.g. Diploma in ICT Graduation"
                  className="w-full h-10 px-3 text-sm border border-[#D1D5DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E3F]"
                />
              </div>

              <div>
                <label htmlFor="m-grad-date" className="block text-xs font-medium text-[#374151] mb-1.5">
                  Graduation Date
                </label>
                <input
                  id="m-grad-date"
                  type="date"
                  value={graduationDate}
                  onChange={(e) => setGraduationDate(e.target.value)}
                  className="w-full h-10 px-3 text-sm border border-[#D1D5DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E3F] tabular-nums"
                />
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-[#E5E7EB] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 text-sm font-medium border border-[#D1D5DB] text-[#374151] rounded-lg hover:bg-[#F3F4F6] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-10 px-5 text-sm font-medium bg-[#164E3F] text-white rounded-lg hover:bg-[#113D31] transition-colors"
            >
              {editingMember ? 'Save Changes' : 'Add to Family'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
