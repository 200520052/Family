import { useEffect, useState } from 'react';
import { Calendar, GitBranch, GraduationCap, MapPin, Pencil, Trash2, X } from 'lucide-react';
import { FamilyMember } from '../types/family';
import { MemberAvatar } from './MemberAvatar';
import {
  calculateAge,
  formatBirthDateFull,
  getUpcomingBirthdays,
  getUpcomingGraduations,
} from '../utils/birthday';

interface MemberDetailModalProps {
  member: FamilyMember | null;
  allMembers: FamilyMember[];
  onClose: () => void;
  onSelectRelative: (member: FamilyMember) => void;
  onFocusInTree: (memberId: string) => void;
  onEdit: (member: FamilyMember) => void;
  onDelete: (memberId: string) => void;
}

export function MemberDetailModal({
  member,
  allMembers,
  onClose,
  onSelectRelative,
  onFocusInTree,
  onEdit,
  onDelete,
}: MemberDetailModalProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setConfirmDelete(false);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (member) window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [member, onClose]);

  if (!member) return null;

  const age = calculateAge(member.birthDate);
  const nextBday = getUpcomingBirthdays([member])[0];
  const nextGrad = getUpcomingGraduations([member])[0];
  const spouse = member.spouseId
    ? allMembers.find((m) => m.id === member.spouseId) ?? null
    : null;
  const parents = member.parentIds
    .map((pid) => allMembers.find((m) => m.id === pid))
    .filter((m): m is FamilyMember => Boolean(m));
  const children = allMembers.filter((m) => m.parentIds.includes(member.id));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${member.name} profile`}
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white rounded-2xl border border-[#E5E7EB] shadow-xl p-6 md:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="flex items-start justify-between gap-4 pb-6 border-b border-[#E5E7EB]">
          <div className="flex items-center gap-5 min-w-0">
            <MemberAvatar
              name={member.name}
              avatarUrl={member.avatarUrl}
              tone={member.monogramTone}
              size="xl"
            />
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#164E3F]">
                Generation {member.generation} · {member.role}
              </p>
              <h2 className="text-2xl md:text-3xl font-semibold text-[#111827] mt-1 truncate">
                {member.name}
              </h2>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#6B7280] mt-2">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>{member.location}</span>
                </span>
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>
                    Born {formatBirthDateFull(member.birthDate)} (Age {age})
                  </span>
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile"
            className="w-10 h-10 flex items-center justify-center rounded-lg text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827] transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Bio & Favorite Memory */}
        <div className="py-6 space-y-5 border-b border-[#E5E7EB]">
          <div>
            <h3 className="text-xs font-semibold text-[#6B7280] uppercase tracking-wider mb-2">
              About
            </h3>
            <p className="text-sm md:text-base text-[#1F2937] leading-relaxed">{member.bio}</p>
          </div>

          {member.favoriteMemory && (
            <div className="bg-[#F8F9FA] border border-[#E5E7EB] rounded-xl p-4">
              <p className="text-xs font-medium text-[#164E3F] mb-1">Favorite Family Memory</p>
              <p className="text-sm text-[#374151] italic leading-relaxed">
                “{member.favoriteMemory}”
              </p>
            </div>
          )}

          {(member.education || nextGrad) && (
            <div className="bg-[#F8F9FA] border border-[#E5E7EB] rounded-xl p-4 space-y-1.5">
              <p className="text-xs font-medium text-[#164E3F] inline-flex items-center gap-1.5">
                <GraduationCap className="w-3.5 h-3.5" />
                <span>Education & Milestones</span>
              </p>
              {member.education && (
                <p className="text-sm font-medium text-[#111827]">{member.education}</p>
              )}
              {nextGrad && (
                <p className="text-xs text-[#4B5563] tabular-nums">
                  Upcoming: {nextGrad.title} · {nextGrad.formattedDate} ({nextGrad.countdownLabel})
                </p>
              )}
            </div>
          )}

          {nextBday && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-[#374151]">
              <span>
                Next birthday: <strong className="text-[#111827]">{nextBday.formattedDate}</strong>
              </span>
              <span className="text-xs font-medium text-[#164E3F] tabular-nums">
                {nextBday.countdownLabel} · Turning {nextBday.turningAge}
              </span>
            </div>
          )}
        </div>

        {/* Family Links */}
        <div className="py-6 space-y-4 border-b border-[#E5E7EB]">
          <h3 className="text-xs font-semibold text-[#6B7280] uppercase tracking-wider">
            Family Connections
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <p className="text-xs text-[#6B7280] mb-1.5">Partner / Spouse</p>
              {spouse ? (
                <button
                  type="button"
                  onClick={() => onSelectRelative(spouse)}
                  className="text-sm font-medium text-[#164E3F] hover:underline text-left"
                >
                  {spouse.name}
                </button>
              ) : (
                <span className="text-xs text-[#9CA3AF]">Not listed</span>
              )}
            </div>

            <div>
              <p className="text-xs text-[#6B7280] mb-1.5">Parents</p>
              {parents.length > 0 ? (
                <div className="flex flex-col gap-1">
                  {parents.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onSelectRelative(p)}
                      className="text-sm font-medium text-[#164E3F] hover:underline text-left"
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
              ) : (
                <span className="text-xs text-[#9CA3AF]">Root generation</span>
              )}
            </div>

            <div>
              <p className="text-xs text-[#6B7280] mb-1.5">Children</p>
              {children.length > 0 ? (
                <div className="flex flex-col gap-1">
                  {children.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => onSelectRelative(c)}
                      className="text-sm font-medium text-[#164E3F] hover:underline text-left"
                    >
                      {c.name}
                    </button>
                  ))}
                </div>
              ) : (
                <span className="text-xs text-[#9CA3AF]">None listed</span>
              )}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="pt-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="h-10 px-3.5 inline-flex items-center gap-1.5 text-sm font-medium text-[#991B1B] border border-[#FECACA] bg-[#FEF2F2] rounded-lg hover:bg-[#FEE2E2] transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                <span>Remove</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onDelete(member.id);
                    onClose();
                  }}
                  className="h-10 px-3.5 text-sm font-medium text-white bg-[#B91C1C] rounded-lg hover:bg-[#991B1B] transition-colors"
                >
                  Confirm Remove
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="h-10 px-3 text-sm font-medium text-[#4B5563] hover:text-[#111827]"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                onFocusInTree(member.id);
                onClose();
              }}
              className="h-10 px-4 inline-flex items-center gap-2 text-sm font-medium border border-[#D1D5DB] text-[#111827] rounded-lg hover:bg-[#F3F4F6] transition-colors"
            >
              <GitBranch className="w-4 h-4" />
              <span>Locate in Tree</span>
            </button>

            <button
              type="button"
              onClick={() => onEdit(member)}
              className="h-10 px-4 inline-flex items-center gap-2 text-sm font-medium bg-[#164E3F] text-white rounded-lg hover:bg-[#113D31] transition-colors"
            >
              <Pencil className="w-4 h-4" />
              <span>Edit Profile</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
