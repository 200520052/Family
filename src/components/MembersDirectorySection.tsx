import { useMemo, useState } from 'react';
import { GraduationCap, MapPin, Search, UserPlus } from 'lucide-react';
import { FamilyMember } from '../types/family';
import { MemberAvatar } from './MemberAvatar';
import { calculateAge, formatBirthDateFull } from '../utils/birthday';

interface MembersDirectorySectionProps {
  members: FamilyMember[];
  onSelectMember: (member: FamilyMember) => void;
  onAddMember: () => void;
}

export function MembersDirectorySection({
  members,
  onSelectMember,
  onAddMember,
}: MembersDirectorySectionProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [generationFilter, setGenerationFilter] = useState<'all' | 1 | 2 | 3 | 4>('all');

  const availableGenerations = useMemo(() => {
    const gens = Array.from(new Set(members.map((m) => m.generation))).sort((a, b) => a - b);
    return gens;
  }, [members]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return members.filter((m) => {
      if (generationFilter !== 'all' && m.generation !== generationFilter) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.role.toLowerCase().includes(q) ||
        m.location.toLowerCase().includes(q) ||
        m.bio.toLowerCase().includes(q) ||
        (m.education?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [members, searchQuery, generationFilter]);

  return (
    <section id="members" className="py-16 md:py-20 border-t border-[#E5E7EB]">
      <div className="max-w-[1280px] mx-auto px-6 md:px-10">
        {/* Header & Filter Bar */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div>
            <p className="text-xs font-medium text-[#164E3F] tracking-wide mb-2">
              Family Directory
            </p>
            <h2 className="text-3xl md:text-4xl font-semibold tracking-tight text-[#111827] text-balance">
              Meet the Family
            </h2>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            {/* Search Input */}
            <div className="relative">
              <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search name, city, or story..."
                aria-label="Search family members"
                className="w-full sm:w-64 h-10 pl-9 pr-3 text-sm bg-white border border-[#D1D5DB] rounded-lg text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#164E3F]"
              />
            </div>

            {/* Generation Filter Segmented Control */}
            <div
              role="tablist"
              aria-label="Filter by generation"
              className="flex items-center gap-1 p-1 bg-[#ECEEF1] rounded-lg overflow-x-auto"
            >
              <button
                type="button"
                role="tab"
                aria-selected={generationFilter === 'all'}
                onClick={() => setGenerationFilter('all')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  generationFilter === 'all'
                    ? 'bg-white text-[#111827] shadow-sm'
                    : 'text-[#4B5563] hover:text-[#111827]'
                }`}
              >
                All ({members.length})
              </button>
              {availableGenerations.map((gen) => (
                <button
                  key={gen}
                  type="button"
                  role="tab"
                  aria-selected={generationFilter === gen}
                  onClick={() => setGenerationFilter(gen)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    generationFilter === gen
                      ? 'bg-white text-[#111827] shadow-sm'
                      : 'text-[#4B5563] hover:text-[#111827]'
                  }`}
                >
                  Gen {gen}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 3-Column Editorial Profile Grid */}
        {filteredMembers.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredMembers.map((member) => {
              const age = calculateAge(member.birthDate);
              return (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => onSelectMember(member)}
                  className="group text-left bg-white border border-[#E5E7EB] rounded-2xl p-6 hover:border-[#164E3F]/50 transition-all duration-150 flex flex-col justify-between focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#164E3F]"
                >
                  <div>
                    <div className="flex items-start gap-4 mb-4">
                      <MemberAvatar
                        name={member.name}
                        avatarUrl={member.avatarUrl}
                        tone={member.monogramTone}
                        size="xl"
                      />
                      <div className="min-w-0 pt-1">
                        <h3 className="text-lg font-semibold text-[#111827] group-hover:text-[#164E3F] transition-colors truncate">
                          {member.name}
                        </h3>
                        <p className="text-xs text-[#6B7280] mt-1">
                          {member.role} <span aria-hidden="true">·</span> Gen {member.generation}
                        </p>
                        <p className="text-xs text-[#4B5563] mt-1.5 flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-[#6B7280] shrink-0" />
                          <span className="truncate">{member.location}</span>
                        </p>
                      </div>
                    </div>

                    <p className="text-sm text-[#374151] leading-relaxed line-clamp-2">
                      {member.bio}
                    </p>

                    {member.education && (
                      <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-[#164E3F]">
                        <GraduationCap className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{member.education}</span>
                      </p>
                    )}
                  </div>

                  <div className="mt-5 pt-4 border-t border-[#F3F4F6] flex items-center justify-between text-xs text-[#6B7280] tabular-nums">
                    <span>
                      Born {formatBirthDateFull(member.birthDate)} · Age {age}
                    </span>
                    <span className="font-medium text-[#164E3F] group-hover:translate-x-0.5 transition-transform">
                      View profile
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="bg-white border border-[#E5E7EB] rounded-2xl p-12 text-center">
            <p className="text-base font-medium text-[#111827]">
              No family members match your current filter.
            </p>
            <p className="text-sm text-[#6B7280] mt-1">
              Clear your search or add a new member to the archive.
            </p>
            <div className="mt-5 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setGenerationFilter('all');
                }}
                className="h-10 px-4 text-sm font-medium border border-[#D1D5DB] text-[#111827] rounded-lg hover:bg-[#F3F4F6] transition-colors"
              >
                Clear Filters
              </button>
              <button
                type="button"
                onClick={onAddMember}
                className="h-10 px-4 inline-flex items-center gap-2 text-sm font-medium bg-[#164E3F] text-white rounded-lg hover:bg-[#113D31] transition-colors"
              >
                <UserPlus className="w-4 h-4" />
                <span>Add Member</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
