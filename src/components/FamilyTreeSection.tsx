import React, { useMemo, useRef, useState } from 'react';
import {
  Maximize2,
  Minus,
  Plus,
  RotateCcw,
  UserPlus,
  Users,
  Calendar,
  GraduationCap,
  MapPin,
  ArrowUpRight,
} from 'lucide-react';
import { FamilyMember } from '../types/family';
import { MemberAvatar } from './MemberAvatar';
import { calculateAge, formatBirthDateFull, getUpcomingBirthdays } from '../utils/birthday';

interface FamilyTreeSectionProps {
  members: FamilyMember[];
  selectedMemberId: string | null;
  onSelectMember: (memberId: string) => void;
  onOpenMemberDetail: (member: FamilyMember) => void;
  onAddRelative: (prefillParentIds?: string[], prefillGeneration?: 1 | 2 | 3 | 4) => void;
}

interface TreeUnit {
  id: string;
  members: FamilyMember[];
  level: number;
  x: number;
  y: number;
  width: number;
}

interface PositionedNode {
  member: FamilyMember;
  x: number;
  y: number;
  level: number;
}

interface ConnectorLine {
  id: string;
  path: string;
  isHighlighted: boolean;
  kind: 'couple' | 'lineage';
}

const NODE_W = 244;
const NODE_H = 82;
const SPOUSE_GAP = 26;
const UNIT_GAP = 44;
const ROW_GAP = 152;
const CANVAS_PAD_X = 56;
const CANVAS_PAD_Y = 48;

export function FamilyTreeSection({
  members,
  selectedMemberId,
  onSelectMember,
  onOpenMemberDetail,
  onAddRelative,
}: FamilyTreeSectionProps) {
  const [zoom, setZoom] = useState(0.92);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [branchFilter, setBranchFilter] = useState<string>('all');
  const dragStartRef = useRef<{ x: number; y: number; startPanX: number; startPanY: number } | null>(
    null,
  );

  // Determine branch filter options (generation 1 or 2 parents who have children)
  const branchOptions = useMemo(() => {
    return members.filter((m) =>
      members.some((child) => child.parentIds.includes(m.id)),
    );
  }, [members]);

  // Filter visible members if a branch root is chosen
  const visibleMembers = useMemo(() => {
    if (branchFilter === 'all') return members;
    const root = members.find((m) => m.id === branchFilter);
    if (!root) return members;

    const includedIds = new Set<string>([root.id]);
    if (root.spouseId) includedIds.add(root.spouseId);

    // Include ancestors of root
    const addAncestors = (id: string) => {
      const m = members.find((x) => x.id === id);
      if (!m) return;
      m.parentIds.forEach((pid) => {
        if (!includedIds.has(pid)) {
          includedIds.add(pid);
          const p = members.find((x) => x.id === pid);
          if (p?.spouseId) includedIds.add(p.spouseId);
          addAncestors(pid);
        }
      });
    };
    addAncestors(root.id);

    // Include descendants of root
    const addDescendants = (id: string) => {
      members.forEach((candidate) => {
        if (candidate.parentIds.includes(id) && !includedIds.has(candidate.id)) {
          includedIds.add(candidate.id);
          if (candidate.spouseId) includedIds.add(candidate.spouseId);
          addDescendants(candidate.id);
        }
      });
    };
    addDescendants(root.id);

    return members.filter((m) => includedIds.has(m.id));
  }, [members, branchFilter]);

  const activeSelectedId = useMemo(() => {
    if (selectedMemberId && visibleMembers.some((m) => m.id === selectedMemberId)) {
      return selectedMemberId;
    }
    return visibleMembers[0]?.id ?? null;
  }, [selectedMemberId, visibleMembers]);

  const selectedMember = useMemo(
    () => members.find((m) => m.id === activeSelectedId) ?? null,
    [members, activeSelectedId],
  );

  // Set of directly connected IDs to selectedMember (self, spouse, parents, children, siblings)
  const relatedIds = useMemo(() => {
    if (!selectedMember) return new Set<string>();
    const set = new Set<string>([selectedMember.id]);
    if (selectedMember.spouseId) set.add(selectedMember.spouseId);
    selectedMember.parentIds.forEach((pid) => set.add(pid));
    members.forEach((m) => {
      if (m.parentIds.includes(selectedMember.id)) set.add(m.id);
      if (
        selectedMember.parentIds.length > 0 &&
        m.parentIds.some((pid) => selectedMember.parentIds.includes(pid))
      ) {
        set.add(m.id);
      }
    });
    return set;
  }, [selectedMember, members]);

  // Compute deterministic layout for all visible members
  const layout = useMemo(() => {
    const memberMap = new Map(visibleMembers.map((m) => [m.id, m]));
    const levels = new Map<string, number>();

    // Compute topological generation level
    const computeLevel = (id: string, visited = new Set<string>()): number => {
      if (levels.has(id)) return levels.get(id)!;
      if (visited.has(id)) return 0;
      visited.add(id);

      const m = memberMap.get(id);
      if (!m) return 0;

      const validParents = m.parentIds.filter((pid) => memberMap.has(pid));
      let lvl = Math.max(0, (m.generation || 1) - 1);
      if (validParents.length > 0) {
        lvl = Math.max(...validParents.map((pid) => computeLevel(pid, visited))) + 1;
      }
      levels.set(id, lvl);
      return lvl;
    };

    visibleMembers.forEach((m) => computeLevel(m.id));

    // Align spouses to the same level
    let changed = true;
    let guard = 0;
    while (changed && guard < 10) {
      changed = false;
      guard += 1;
      visibleMembers.forEach((m) => {
        if (m.spouseId && memberMap.has(m.spouseId)) {
          const l1 = levels.get(m.id) ?? 0;
          const l2 = levels.get(m.spouseId) ?? 0;
          if (l1 !== l2) {
            const maxL = Math.max(l1, l2);
            levels.set(m.id, maxL);
            levels.set(m.spouseId, maxL);
            changed = true;
          }
        }
      });
    }

    // Group into units per level
    const maxLevel = Math.max(0, ...Array.from(levels.values()));
    const unitsByLevel: TreeUnit[][] = Array.from({ length: maxLevel + 1 }, () => []);
    const assigned = new Set<string>();

    // Deterministic order: people with parents first or sorted by birthDate
    const sortedMembers = [...visibleMembers].sort((a, b) =>
      a.birthDate.localeCompare(b.birthDate),
    );

    sortedMembers.forEach((m) => {
      if (assigned.has(m.id)) return;
      const lvl = levels.get(m.id) ?? 0;
      const spouse = m.spouseId ? memberMap.get(m.spouseId) : undefined;

      if (spouse && !assigned.has(spouse.id)) {
        // Put the partner who has parents inside this family first if helpful
        const pair =
          spouse.parentIds.length > m.parentIds.length ? [spouse, m] : [m, spouse];
        assigned.add(m.id);
        assigned.add(spouse.id);
        unitsByLevel[lvl].push({
          id: `${pair[0].id}__${pair[1].id}`,
          members: pair,
          level: lvl,
          x: 0,
          y: CANVAS_PAD_Y + lvl * ROW_GAP,
          width: NODE_W * 2 + SPOUSE_GAP,
        });
      } else {
        assigned.add(m.id);
        unitsByLevel[lvl].push({
          id: m.id,
          members: [m],
          level: lvl,
          x: 0,
          y: CANVAS_PAD_Y + lvl * ROW_GAP,
          width: NODE_W,
        });
      }
    });

    // Position row 0 first, then sort subsequent rows by parent unit X center
    const memberCenterX = new Map<string, number>();

    const layoutRow = (lvl: number) => {
      const units = unitsByLevel[lvl];
      if (lvl > 0) {
        units.sort((ua, ub) => {
          const getParentX = (u: TreeUnit) => {
            const pXs: number[] = [];
            u.members.forEach((m) => {
              m.parentIds.forEach((pid) => {
                const px = memberCenterX.get(pid);
                if (px !== undefined) pXs.push(px);
              });
            });
            if (pXs.length === 0) return 99999;
            return pXs.reduce((sum, v) => sum + v, 0) / pXs.length;
          };
          return getParentX(ua) - getParentX(ub);
        });
      }

      const totalWidth =
        units.reduce((sum, u) => sum + u.width, 0) +
        Math.max(0, units.length - 1) * UNIT_GAP;

      let cursorX = CANVAS_PAD_X;
      // Store tentative relative x; we will center all rows after computing maxRowWidth
      units.forEach((u) => {
        u.x = cursorX;
        u.members.forEach((m, idx) => {
          const mx = cursorX + idx * (NODE_W + SPOUSE_GAP);
          memberCenterX.set(m.id, mx + NODE_W / 2);
        });
        cursorX += u.width + UNIT_GAP;
      });
      return totalWidth;
    };

    const rowWidths = unitsByLevel.map((_, lvl) => layoutRow(lvl));
    const maxRowWidth = Math.max(640, ...rowWidths);

    // Center each row around maxRowWidth / 2
    const positionedNodes: PositionedNode[] = [];
    const nodePosMap = new Map<string, PositionedNode>();
    const unitPosMap = new Map<string, TreeUnit>();

    unitsByLevel.forEach((units, lvl) => {
      const rowWidth = rowWidths[lvl];
      const offset = Math.max(0, (maxRowWidth - rowWidth) / 2);
      units.forEach((u) => {
        u.x += offset;
        unitPosMap.set(u.id, u);
        u.members.forEach((m, idx) => {
          const pos: PositionedNode = {
            member: m,
            x: u.x + idx * (NODE_W + SPOUSE_GAP),
            y: u.y,
            level: lvl,
          };
          positionedNodes.push(pos);
          nodePosMap.set(m.id, pos);
        });
      });
    });

    // Build SVG connector paths
    const connectors: ConnectorLine[] = [];

    // 1. Couple union lines
    unitsByLevel.forEach((units) => {
      units.forEach((u) => {
        if (u.members.length === 2) {
          const left = nodePosMap.get(u.members[0].id)!;
          const right = nodePosMap.get(u.members[1].id)!;
          const yMid = left.y + NODE_H / 2;
          const xStart = left.x + NODE_W;
          const xEnd = right.x;
          const isHighlighted =
            relatedIds.has(u.members[0].id) && relatedIds.has(u.members[1].id);
          connectors.push({
            id: `couple-${u.id}`,
            path: `M ${xStart} ${yMid} L ${xEnd} ${yMid}`,
            isHighlighted,
            kind: 'couple',
          });
        }
      });
    });

    // 2. Parent-to-child orthogonal branches grouped by parent pair key
    const childrenByParentKey = new Map<string, PositionedNode[]>();
    positionedNodes.forEach((childPos) => {
      const validParents = childPos.member.parentIds
        .filter((pid) => nodePosMap.has(pid))
        .sort();
      if (validParents.length === 0) return;
      const key = validParents.join('__');
      const arr = childrenByParentKey.get(key) ?? [];
      arr.push(childPos);
      childrenByParentKey.set(key, arr);
    });

    childrenByParentKey.forEach((children, parentKey) => {
      const parentIds = parentKey.split('__');
      const pNodes = parentIds.map((id) => nodePosMap.get(id)!).filter(Boolean);
      if (pNodes.length === 0) return;

      let originX = pNodes[0].x + NODE_W / 2;
      let originY = pNodes[0].y + NODE_H;

      if (pNodes.length === 2) {
        const sortedP = [...pNodes].sort((a, b) => a.x - b.x);
        // Check if spouses are side by side
        if (Math.abs(sortedP[1].x - (sortedP[0].x + NODE_W) - SPOUSE_GAP) < 6) {
          originX = sortedP[0].x + NODE_W + SPOUSE_GAP / 2;
          originY = sortedP[0].y + NODE_H / 2;
        } else {
          originX = (sortedP[0].x + sortedP[1].x + NODE_W) / 2;
          originY = Math.max(sortedP[0].y, sortedP[1].y) + NODE_H;
        }
      }

      const minChildY = Math.min(...children.map((c) => c.y));
      const busY = Math.max(originY + 24, minChildY - 34);

      children.forEach((childPos) => {
        const childTopX = childPos.x + NODE_W / 2;
        const childTopY = childPos.y;
        const isHighlighted =
          Boolean(selectedMember) &&
          (childPos.member.id === selectedMember?.id ||
            parentIds.includes(selectedMember?.id ?? ''));

        const path = `M ${originX} ${originY} L ${originX} ${busY} L ${childTopX} ${busY} L ${childTopX} ${childTopY}`;
        connectors.push({
          id: `lineage-${parentKey}-${childPos.member.id}`,
          path,
          isHighlighted,
          kind: 'lineage',
        });
      });
    });

    const canvasWidth = maxRowWidth + CANVAS_PAD_X * 2;
    const canvasHeight = CANVAS_PAD_Y * 2 + (maxLevel + 1) * ROW_GAP - (ROW_GAP - NODE_H);

    return {
      nodes: positionedNodes,
      connectors,
      canvasWidth,
      canvasHeight,
    };
  }, [visibleMembers, relatedIds, selectedMember]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    setIsDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      startPanX: pan.x,
      startPanY: pan.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || !dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setPan({
      x: dragStartRef.current.startPanX + dx,
      y: dragStartRef.current.startPanY + dy,
    });
  };

  const handlePointerUp = () => {
    setIsDragging(false);
    dragStartRef.current = null;
  };

  const resetView = () => {
    setZoom(0.92);
    setPan({ x: 0, y: 0 });
  };

  // Selected member relationships for inspector
  const selectedRelations = useMemo(() => {
    if (!selectedMember) return null;
    const spouse = selectedMember.spouseId
      ? members.find((m) => m.id === selectedMember.spouseId) ?? null
      : null;
    const parents = selectedMember.parentIds
      .map((pid) => members.find((m) => m.id === pid))
      .filter((m): m is FamilyMember => Boolean(m));
    const children = members.filter((m) => m.parentIds.includes(selectedMember.id));
    const nextBday = getUpcomingBirthdays([selectedMember])[0];
    return { spouse, parents, children, nextBday };
  }, [selectedMember, members]);

  return (
    <section id="tree" className="py-16 md:py-20 border-t border-[#E5E7EB]">
      <div className="max-w-[1280px] mx-auto px-6 md:px-10">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
          <div>
            <p className="text-xs font-medium text-[#164E3F] tracking-wide mb-2">
              Lineage & Connections
            </p>
            <h2 className="text-3xl md:text-4xl font-semibold tracking-tight text-[#111827] text-balance">
              Interactive Family Tree
            </h2>
          </div>

          {/* Tree Controls Toolbar */}
          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="branch-filter" className="sr-only">
              Focus family branch
            </label>
            <select
              id="branch-filter"
              value={branchFilter}
              onChange={(e) => {
                setBranchFilter(e.target.value);
                setPan({ x: 0, y: 0 });
              }}
              className="h-10 px-3 text-sm bg-white border border-[#D1D5DB] rounded-lg text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#164E3F]"
            >
              <option value="all">All Family Branches</option>
              {branchOptions.map((m) => (
                <option key={m.id} value={m.id}>
                  Branch: {m.name}
                </option>
              ))}
            </select>

            <div className="flex items-center bg-white border border-[#D1D5DB] rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.55, Number((z - 0.12).toFixed(2))))}
                aria-label="Zoom out"
                className="w-9 h-9 flex items-center justify-center rounded-md text-[#374151] hover:bg-[#F3F4F6] transition-colors"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="px-2 text-xs font-medium text-[#374151] tabular-nums min-w-[46px] text-center">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.4, Number((z + 0.12).toFixed(2))))}
                aria-label="Zoom in"
                className="w-9 h-9 flex items-center justify-center rounded-md text-[#374151] hover:bg-[#F3F4F6] transition-colors"
              >
                <Plus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={resetView}
                aria-label="Reset tree view"
                title="Center tree"
                className="w-9 h-9 flex items-center justify-center rounded-md text-[#374151] hover:bg-[#F3F4F6] transition-colors border-l border-[#E5E7EB]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => onAddRelative()}
              className="h-10 px-4 inline-flex items-center gap-2 text-sm font-medium bg-[#164E3F] text-white rounded-lg hover:bg-[#113D31] transition-colors whitespace-nowrap shrink-0"
            >
              <UserPlus className="w-4 h-4" />
              <span>Add Relative</span>
            </button>
          </div>
        </div>

        {/* Main Tree Workspace: Canvas + Selected Member Inspector */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6 items-stretch">
          {/* Interactive Pan/Zoom Canvas */}
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
            className={`relative min-h-[520px] lg:min-h-[580px] bg-white border border-[#E5E7EB] rounded-2xl overflow-hidden select-none ${
              isDragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
          >
            {/* Subtle dot grid surface */}
            <div
              className="absolute inset-0 pointer-events-none opacity-45"
              style={{
                backgroundImage: 'radial-gradient(#D1D5DB 1px, transparent 1px)',
                backgroundSize: '24px 24px',
              }}
            />

            {/* Helper instruction */}
            <div className="absolute top-4 left-4 z-10 pointer-events-none bg-white/90 backdrop-blur-sm border border-[#E5E7EB] rounded-lg px-3 py-1.5 text-xs text-[#4B5563]">
              Drag canvas to pan · Click any member to trace lineage
            </div>

            {/* Transformed Tree Layer */}
            <div className="w-full h-full flex items-start justify-center overflow-auto lg:overflow-hidden pt-10 pb-8">
              <div
                style={{
                  width: layout.canvasWidth,
                  height: layout.canvasHeight,
                  transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                  transformOrigin: 'top center',
                }}
                className="relative transition-transform duration-150 ease-out shrink-0"
              >
                {/* Connector SVG */}
                <svg
                  width={layout.canvasWidth}
                  height={layout.canvasHeight}
                  className="absolute inset-0 pointer-events-none"
                >
                  {layout.connectors.map((c) => (
                    <path
                      key={c.id}
                      d={c.path}
                      fill="none"
                      stroke={
                        c.isHighlighted
                          ? '#164E3F'
                          : c.kind === 'couple'
                            ? '#9CA3AF'
                            : '#CBD5E1'
                      }
                      strokeWidth={c.isHighlighted ? 2.25 : 1.5}
                      strokeDasharray={c.kind === 'couple' ? '4 3' : undefined}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  ))}
                </svg>

                {/* Member Nodes */}
                {layout.nodes.map(({ member, x, y }) => {
                  const isSelected = member.id === activeSelectedId;
                  const isRelated = relatedIds.has(member.id);
                  const age = calculateAge(member.birthDate);

                  return (
                    <button
                      key={member.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectMember(member.id);
                      }}
                      style={{
                        left: x,
                        top: y,
                        width: NODE_W,
                        height: NODE_H,
                      }}
                      className={`absolute text-left rounded-xl p-3 flex items-center gap-3 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#164E3F] ${
                        isSelected
                          ? 'bg-[#164E3F] text-white border border-[#164E3F] shadow-md'
                          : isRelated
                            ? 'bg-white text-[#111827] border-2 border-[#164E3F]/50 shadow-sm hover:border-[#164E3F]'
                            : 'bg-white text-[#111827] border border-[#E5E7EB] opacity-65 hover:opacity-100 hover:border-[#9CA3AF]'
                      }`}
                    >
                      <MemberAvatar
                        name={member.name}
                        avatarUrl={member.avatarUrl}
                        tone={member.monogramTone}
                        size="md"
                      />
                      <div className="min-w-0 flex-1">
                        <div
                          className={`text-sm font-semibold truncate ${
                            isSelected ? 'text-white' : 'text-[#111827]'
                          }`}
                        >
                          {member.name}
                        </div>
                        <div
                          className={`text-xs truncate mt-0.5 ${
                            isSelected ? 'text-white/80' : 'text-[#6B7280]'
                          }`}
                        >
                          {member.role}
                        </div>
                        <div
                          className={`text-[11px] tabular-nums mt-0.5 ${
                            isSelected ? 'text-white/75' : 'text-[#6B7280]'
                          }`}
                        >
                          Age {age} · Gen {member.generation}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Selected Member Inspector Panel */}
          <aside className="bg-white border border-[#E5E7EB] rounded-2xl p-6 flex flex-col justify-between">
            {selectedMember && selectedRelations ? (
              <div>
                <div className="flex items-start justify-between gap-4 pb-5 border-b border-[#E5E7EB]">
                  <div className="flex items-center gap-4 min-w-0">
                    <MemberAvatar
                      name={selectedMember.name}
                      avatarUrl={selectedMember.avatarUrl}
                      tone={selectedMember.monogramTone}
                      size="lg"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#164E3F]">
                        Generation {selectedMember.generation} · {selectedMember.role}
                      </p>
                      <h3 className="text-xl font-semibold text-[#111827] truncate mt-0.5">
                        {selectedMember.name}
                      </h3>
                      <p className="text-xs text-[#6B7280] mt-1 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{selectedMember.location}</span>
                      </p>
                    </div>
                  </div>
                </div>

                <div className="py-5 space-y-4 border-b border-[#E5E7EB]">
                  <p className="text-sm text-[#374151] leading-relaxed">{selectedMember.bio}</p>

                  {selectedMember.education && (
                    <p className="text-xs font-medium text-[#164E3F] flex items-center gap-1.5">
                      <GraduationCap className="w-3.5 h-3.5 shrink-0" />
                      <span>{selectedMember.education}</span>
                    </p>
                  )}

                  <div className="flex items-center justify-between text-xs text-[#4B5563] pt-1">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-[#164E3F]" />
                      <span>Born {formatBirthDateFull(selectedMember.birthDate)}</span>
                    </span>
                    {selectedRelations.nextBday && (
                      <span className="font-medium text-[#164E3F] tabular-nums">
                        {selectedRelations.nextBday.countdownLabel} (Turns{' '}
                        {selectedRelations.nextBday.turningAge})
                      </span>
                    )}
                  </div>
                </div>

                {/* Clickable Family Connections */}
                <div className="py-5 space-y-4">
                  <div className="flex items-center gap-2 text-xs font-medium text-[#4B5563]">
                    <Users className="w-3.5 h-3.5" />
                    <span>Direct Family Connections</span>
                  </div>

                  {selectedRelations.spouse && (
                    <div>
                      <p className="text-xs text-[#6B7280] mb-1.5">Partner / Spouse</p>
                      <button
                        type="button"
                        onClick={() => onSelectMember(selectedRelations.spouse!.id)}
                        className="w-full text-left px-3 py-2 rounded-lg border border-[#E5E7EB] hover:border-[#164E3F] hover:bg-[#F8F9FA] text-sm font-medium text-[#111827] transition-colors flex items-center justify-between"
                      >
                        <span className="truncate">{selectedRelations.spouse.name}</span>
                        <ArrowUpRight className="w-3.5 h-3.5 text-[#6B7280] shrink-0" />
                      </button>
                    </div>
                  )}

                  {selectedRelations.parents.length > 0 && (
                    <div>
                      <p className="text-xs text-[#6B7280] mb-1.5">Parents</p>
                      <div className="flex flex-wrap gap-2">
                        {selectedRelations.parents.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => onSelectMember(p.id)}
                            className="px-3 py-1.5 rounded-lg border border-[#E5E7EB] hover:border-[#164E3F] hover:bg-[#F8F9FA] text-xs font-medium text-[#111827] transition-colors whitespace-nowrap"
                          >
                            {p.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {selectedRelations.children.length > 0 && (
                    <div>
                      <p className="text-xs text-[#6B7280] mb-1.5">Children</p>
                      <div className="flex flex-wrap gap-2">
                        {selectedRelations.children.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => onSelectMember(c.id)}
                            className="px-3 py-1.5 rounded-lg border border-[#E5E7EB] hover:border-[#164E3F] hover:bg-[#F8F9FA] text-xs font-medium text-[#111827] transition-colors whitespace-nowrap"
                          >
                            {c.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="py-12 text-center text-sm text-[#6B7280]">
                Select any person on the tree to view their profile and lineage.
              </div>
            )}

            {selectedMember && (
              <div className="pt-4 border-t border-[#E5E7EB] flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onOpenMemberDetail(selectedMember)}
                  className="flex-1 h-10 px-4 inline-flex items-center justify-center gap-2 text-sm font-medium bg-[#111827] text-white rounded-lg hover:bg-[#1F2937] transition-colors whitespace-nowrap"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Full Profile</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const parentIds = selectedMember.spouseId
                      ? [selectedMember.id, selectedMember.spouseId]
                      : [selectedMember.id];
                    const nextGen = Math.min(4, selectedMember.generation + 1) as 1 | 2 | 3 | 4;
                    onAddRelative(parentIds, nextGen);
                  }}
                  className="h-10 px-3.5 inline-flex items-center justify-center gap-1.5 text-sm font-medium border border-[#D1D5DB] text-[#111827] rounded-lg hover:bg-[#F3F4F6] transition-colors whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Child</span>
                </button>
              </div>
            )}
          </aside>
        </div>
      </div>
    </section>
  );
}
