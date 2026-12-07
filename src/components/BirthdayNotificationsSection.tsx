import { useMemo, useState } from 'react';
import {
  Bell,
  Cake,
  CalendarPlus,
  Check,
  Copy,
  GraduationCap,
  PartyPopper,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { FamilyMember } from '../types/family';
import {
  downloadBirthdayICS,
  downloadGraduationICS,
  getUpcomingBirthdays,
  getUpcomingGraduations,
  UpcomingBirthday,
  UpcomingGraduation,
} from '../utils/birthday';
import { MemberAvatar } from './MemberAvatar';

interface BirthdayNotificationsSectionProps {
  members: FamilyMember[];
  acknowledgedKeys: string[];
  previewCelebrationKey: string | null;
  balloonsPaused: boolean;
  onAcknowledge: (notificationKey: string) => void;
  onRestoreDismissed: () => void;
  onSelectMember: (member: FamilyMember) => void;
  onSetPreviewCelebrationKey: (key: string | null) => void;
  onToggleBalloons: () => void;
  onSendMoreBalloons: () => void;
}

type HorizonFilter = 'all' | '90' | '30';

type CelebrationEntry =
  | {
      kind: 'birthday';
      daysUntil: number;
      isToday: boolean;
      isPreview: boolean;
      notificationKey: string;
      data: UpcomingBirthday;
    }
  | {
      kind: 'graduation';
      daysUntil: number;
      isToday: boolean;
      isPreview: boolean;
      notificationKey: string;
      data: UpcomingGraduation;
    };

export function BirthdayNotificationsSection({
  members,
  acknowledgedKeys,
  previewCelebrationKey,
  balloonsPaused,
  onAcknowledge,
  onRestoreDismissed,
  onSelectMember,
  onSetPreviewCelebrationKey,
  onToggleBalloons,
  onSendMoreBalloons,
}: BirthdayNotificationsSectionProps) {
  const [horizon, setHorizon] = useState<HorizonFilter>('all');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showDismissed, setShowDismissed] = useState(false);
  const [alertFeedback, setAlertFeedback] = useState<string>('');

  const allUpcoming = useMemo<CelebrationEntry[]>(() => {
    const bdays: CelebrationEntry[] = getUpcomingBirthdays(members).map((b) => {
      const isPreview = b.notificationKey === previewCelebrationKey;
      const isToday = b.isToday || isPreview;
      return {
        kind: 'birthday',
        daysUntil: isToday ? 0 : b.daysUntil,
        isToday,
        isPreview,
        notificationKey: b.notificationKey,
        data: isToday ? { ...b, daysUntil: 0, isToday: true, countdownLabel: 'Today' } : b,
      };
    });
    const grads: CelebrationEntry[] = getUpcomingGraduations(members).map((g) => {
      const isPreview = g.notificationKey === previewCelebrationKey;
      const isToday = g.isToday || isPreview;
      return {
        kind: 'graduation',
        daysUntil: isToday ? 0 : g.daysUntil,
        isToday,
        isPreview,
        notificationKey: g.notificationKey,
        data: isToday ? { ...g, daysUntil: 0, isToday: true, countdownLabel: 'Today' } : g,
      };
    });
    return [...bdays, ...grads].sort((a, b) => a.daysUntil - b.daysUntil);
  }, [members, previewCelebrationKey]);

  const todayEntries = useMemo(
    () => allUpcoming.filter((item) => item.isToday),
    [allUpcoming],
  );

  const urgentCount = useMemo(
    () =>
      allUpcoming.filter(
        (item) => item.daysUntil <= 30 && !acknowledgedKeys.includes(item.notificationKey),
      ).length,
    [allUpcoming, acknowledgedKeys],
  );

  const visibleCelebrations = useMemo(() => {
    const maxDays = horizon === 'all' ? Infinity : Number(horizon);
    return allUpcoming.filter((item) => {
      if (item.daysUntil > maxDays) return false;
      if (!item.isToday && !showDismissed && acknowledgedKeys.includes(item.notificationKey)) {
        return false;
      }
      return true;
    });
  }, [allUpcoming, horizon, showDismissed, acknowledgedKeys]);

  const handleCopyMessage = async (entry: CelebrationEntry) => {
    const message =
      entry.kind === 'birthday'
        ? `Happy ${entry.data.turningAge}th Birthday, ${entry.data.member.name}! Wishing you a wonderful year ahead filled with warmth and good memories.`
        : `Congratulations on your ${entry.data.title}, ${entry.data.member.name}! So proud of you and excited for everything ahead.`;
    try {
      await navigator.clipboard.writeText(message);
      setCopiedKey(entry.notificationKey);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === entry.notificationKey ? null : prev));
      }, 2000);
    } catch {
      setAlertFeedback('Could not copy automatically. Please copy manually.');
    }
  };

  const handleEnableBrowserAlerts = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setAlertFeedback(
        'Browser desktop notifications are not supported on this device. Use .ics calendar reminders instead.',
      );
      return;
    }

    try {
      const permission = await Notification.requestPermission();
      if (permission === 'granted') {
        const next = allUpcoming[0];
        if (next) {
          if (next.kind === 'birthday') {
            new Notification(`Upcoming Family Birthday: ${next.data.member.name}`, {
              body: `${next.data.formattedDate} (${next.data.countdownLabel}) · Turning ${next.data.turningAge}`,
            });
          } else {
            new Notification(`Upcoming Graduation: ${next.data.member.name}`, {
              body: `${next.data.title} · ${next.data.formattedDate} (${next.data.countdownLabel})`,
            });
          }
        }
        setAlertFeedback('Desktop celebration alerts are enabled.');
      } else {
        setAlertFeedback(
          'Desktop notifications were not granted. You can still download .ics calendar reminders anytime.',
        );
      }
    } catch {
      setAlertFeedback(
        'Unable to trigger browser notification here. Use the Calendar button to save reminders.',
      );
    }
  };

  const handleStartPreview = () => {
    const first = allUpcoming[0];
    if (!first) return;
    onSetPreviewCelebrationKey(first.notificationKey);
  };

  const primaryToday = todayEntries[0] ?? null;
  const isPreviewMode = previewCelebrationKey !== null;

  return (
    <section id="birthdays" className="py-16 md:py-20 border-t border-[#E5E7EB]">
      <div className="max-w-[1280px] mx-auto px-6 md:px-10">
        {/* Section Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
          <div>
            <p className="text-xs font-medium text-[#164E3F] tracking-wide mb-2">
              Birthdays & Milestones · {urgentCount} within 30 days
            </p>
            <h2 className="text-3xl md:text-4xl font-semibold tracking-tight text-[#111827] text-balance">
              Upcoming Celebrations
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Horizon Segmented Filter */}
            <div
              role="tablist"
              aria-label="Celebration timeframe"
              className="flex items-center gap-1 p-1 bg-[#ECEEF1] rounded-lg"
            >
              {[
                { value: 'all' as const, label: 'All Upcoming' },
                { value: '90' as const, label: 'Next 90 Days' },
                { value: '30' as const, label: 'Next 30 Days' },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  role="tab"
                  aria-selected={horizon === opt.value}
                  onClick={() => setHorizon(opt.value)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    horizon === opt.value
                      ? 'bg-white text-[#111827] shadow-sm'
                      : 'text-[#4B5563] hover:text-[#111827]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {allUpcoming.length > 0 && !isPreviewMode && (
              <button
                type="button"
                onClick={handleStartPreview}
                className="h-10 px-4 inline-flex items-center gap-2 text-sm font-medium border border-[#D1D5DB] bg-white text-[#111827] rounded-lg hover:bg-[#F3F4F6] transition-colors whitespace-nowrap shrink-0"
              >
                <PartyPopper className="w-4 h-4 text-[#B45309]" />
                <span>Preview Celebration</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleEnableBrowserAlerts}
              className="h-10 px-4 inline-flex items-center gap-2 text-sm font-medium border border-[#D1D5DB] bg-white text-[#111827] rounded-lg hover:bg-[#F3F4F6] transition-colors whitespace-nowrap shrink-0"
            >
              <Bell className="w-4 h-4 text-[#164E3F]" />
              <span>Test Desktop Alert</span>
            </button>
          </div>
        </div>

        {/* Celebratory Spotlight Banner when a specific celebration day arrives (or is previewed) */}
        {primaryToday && (
          <div className="mb-8 rounded-2xl border border-[#F59E0B]/40 bg-[#FFFBEB] p-6 md:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex items-start gap-4 min-w-0">
              <div className="w-12 h-12 rounded-xl bg-[#FEF3C7] border border-[#FDE68A] flex items-center justify-center shrink-0">
                <PartyPopper className="w-6 h-6 text-[#B45309]" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#B45309] tracking-wide">
                  {isPreviewMode ? 'Celebration Day Preview' : "Today's Family Celebration"}
                </p>
                <h3 className="font-display text-2xl md:text-3xl font-semibold text-[#111827] mt-1">
                  {todayEntries.length > 1
                    ? `${todayEntries.length} Family Celebrations Today`
                    : primaryToday.kind === 'birthday'
                      ? `Happy Birthday, ${primaryToday.data.member.name}!`
                      : `Congratulations, ${primaryToday.data.member.name}!`}
                </h3>
                <p className="text-sm text-[#4B5563] mt-1.5">
                  {todayEntries.length > 1
                    ? todayEntries.map((e) => e.data.member.name).join(' · ')
                    : primaryToday.kind === 'birthday'
                      ? `Turning ${primaryToday.data.turningAge} today · ${primaryToday.data.formattedDate}`
                      : `${primaryToday.data.title} · ${primaryToday.data.formattedDate}`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {isPreviewMode && allUpcoming.length > 1 && (
                <select
                  aria-label="Choose celebration day to preview"
                  value={previewCelebrationKey ?? ''}
                  onChange={(e) => onSetPreviewCelebrationKey(e.target.value || null)}
                  className="h-10 px-3 text-xs font-medium bg-white border border-[#D1D5DB] text-[#111827] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#164E3F]"
                >
                  {allUpcoming.map((item) => (
                    <option key={item.notificationKey} value={item.notificationKey}>
                      {item.data.member.name.split(' ')[0]} ·{' '}
                      {item.kind === 'birthday' ? 'Birthday' : 'Graduation'}
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                onClick={onSendMoreBalloons}
                className="h-10 px-4 inline-flex items-center gap-2 text-xs font-medium bg-[#164E3F] text-white rounded-lg hover:bg-[#113D31] transition-colors whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Send More Balloons</span>
              </button>

              <button
                type="button"
                onClick={onToggleBalloons}
                className="h-10 px-3.5 inline-flex items-center gap-1.5 text-xs font-medium bg-white border border-[#D1D5DB] text-[#111827] rounded-lg hover:bg-[#F3F4F6] transition-colors whitespace-nowrap shrink-0"
              >
                {balloonsPaused ? (
                  <>
                    <Play className="w-3.5 h-3.5 text-[#164E3F]" />
                    <span>Show Balloons</span>
                  </>
                ) : (
                  <>
                    <Pause className="w-3.5 h-3.5 text-[#6B7280]" />
                    <span>Pause Balloons</span>
                  </>
                )}
              </button>

              {isPreviewMode && (
                <button
                  type="button"
                  onClick={() => onSetPreviewCelebrationKey(null)}
                  className="h-10 px-3.5 inline-flex items-center gap-1.5 text-xs font-medium bg-white border border-[#D1D5DB] text-[#374151] rounded-lg hover:bg-[#F3F4F6] transition-colors whitespace-nowrap shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Exit Preview</span>
                </button>
              )}
            </div>
          </div>
        )}

        {alertFeedback && (
          <div className="mb-6 px-4 py-3 bg-white border border-[#E5E7EB] rounded-xl text-sm text-[#374151] flex items-center justify-between gap-4">
            <span>{alertFeedback}</span>
            <button
              type="button"
              onClick={() => setAlertFeedback('')}
              className="text-xs font-medium text-[#6B7280] hover:text-[#111827]"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Notification List */}
        {visibleCelebrations.length > 0 ? (
          <div className="bg-white border border-[#E5E7EB] rounded-2xl divide-y divide-[#E5E7EB] overflow-hidden">
            {visibleCelebrations.map((entry) => {
              const member = entry.data.member;
              const isDismissed = !entry.isToday && acknowledgedKeys.includes(entry.notificationKey);
              const isCopied = copiedKey === entry.notificationKey;
              const isImminent = entry.daysUntil <= 14;

              return (
                <div
                  key={entry.notificationKey}
                  className={`p-5 md:px-7 md:py-5 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors ${
                    entry.isToday
                      ? 'bg-[#FFFBEB]/65'
                      : isDismissed
                        ? 'opacity-60 bg-[#FAFAFA]'
                        : ''
                  }`}
                >
                  {/* Person + Celebration Details */}
                  <div className="flex items-center gap-4 min-w-0">
                    <button
                      type="button"
                      onClick={() => onSelectMember(member)}
                      className="shrink-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#164E3F]"
                    >
                      <MemberAvatar
                        name={member.name}
                        avatarUrl={member.avatarUrl}
                        tone={member.monogramTone}
                        size="md"
                      />
                    </button>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <button
                          type="button"
                          onClick={() => onSelectMember(member)}
                          className="text-base font-semibold text-[#111827] hover:text-[#164E3F] transition-colors text-left"
                        >
                          {member.name}
                        </button>
                        <span className="text-xs text-[#6B7280]">
                          {member.role} <span aria-hidden="true">·</span> {member.location}
                        </span>
                      </div>

                      {entry.kind === 'birthday' ? (
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-sm text-[#374151] tabular-nums">
                          <span className="inline-flex items-center gap-1.5 font-medium">
                            <Cake
                              className={`w-4 h-4 ${
                                entry.isToday || isImminent ? 'text-[#B45309]' : 'text-[#164E3F]'
                              }`}
                            />
                            <span>{entry.data.formattedDate}</span>
                          </span>
                          <span aria-hidden="true" className="text-[#D1D5DB]">
                            /
                          </span>
                          <span>Turning {entry.data.turningAge}</span>
                          <span aria-hidden="true" className="text-[#D1D5DB]">
                            /
                          </span>
                          <span
                            className={`font-semibold ${
                              entry.isToday
                                ? 'text-[#B45309]'
                                : isImminent
                                  ? 'text-[#164E3F]'
                                  : 'text-[#4B5563]'
                            }`}
                          >
                            {entry.isToday ? 'Celebrating Today' : entry.data.countdownLabel}
                          </span>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-sm text-[#374151] tabular-nums">
                          <span
                            className={`inline-flex items-center gap-1.5 font-medium ${
                              entry.isToday ? 'text-[#B45309]' : 'text-[#164E3F]'
                            }`}
                          >
                            <GraduationCap className="w-4 h-4 shrink-0" />
                            <span>{entry.data.title}</span>
                          </span>
                          <span aria-hidden="true" className="text-[#D1D5DB]">
                            /
                          </span>
                          <span>{entry.data.formattedDate}</span>
                          <span aria-hidden="true" className="text-[#D1D5DB]">
                            /
                          </span>
                          <span
                            className={`font-semibold ${
                              entry.isToday ? 'text-[#B45309]' : 'text-[#4B5563]'
                            }`}
                          >
                            {entry.isToday ? 'Graduation Day Today' : entry.data.countdownLabel}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopyMessage(entry)}
                      className={`h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                        entry.isToday
                          ? 'bg-[#164E3F] text-white hover:bg-[#113D31]'
                          : 'border border-[#D1D5DB] text-[#111827] hover:bg-[#F3F4F6]'
                      }`}
                    >
                      {isCopied ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy
                            className={`w-3.5 h-3.5 ${
                              entry.isToday ? 'text-white/90' : 'text-[#6B7280]'
                            }`}
                          />
                          <span>{entry.kind === 'birthday' ? 'Copy Wish' : 'Copy Congrats'}</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        entry.kind === 'birthday'
                          ? downloadBirthdayICS(entry.data)
                          : downloadGraduationICS(entry.data)
                      }
                      className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-medium border border-[#D1D5DB] bg-white text-[#111827] rounded-lg hover:bg-[#F3F4F6] transition-colors whitespace-nowrap"
                    >
                      <CalendarPlus className="w-3.5 h-3.5 text-[#6B7280]" />
                      <span>Add to Calendar</span>
                    </button>

                    {!isDismissed && !entry.isToday && (
                      <button
                        type="button"
                        onClick={() => onAcknowledge(entry.notificationKey)}
                        title="Acknowledge notification"
                        className="h-9 px-3 text-xs font-medium text-[#4B5563] hover:text-[#111827] hover:bg-[#F3F4F6] rounded-lg transition-colors whitespace-nowrap"
                      >
                        Mark Noted
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="bg-white border border-[#E5E7EB] rounded-2xl p-10 text-center">
            <p className="text-base font-medium text-[#111827]">
              No active celebration reminders in this timeframe.
            </p>
            <p className="text-sm text-[#6B7280] mt-1">
              Switch to All Upcoming to see every family birthday and graduation, or restore
              dismissed reminders.
            </p>
          </div>
        )}

        {/* Dismissed notifications control */}
        {acknowledgedKeys.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#6B7280]">
            <span>
              {acknowledgedKeys.length} celebration{' '}
              {acknowledgedKeys.length === 1 ? 'reminder' : 'reminders'} marked as noted.
            </span>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setShowDismissed((v) => !v)}
                className="font-medium text-[#374151] hover:text-[#111827] underline underline-offset-4"
              >
                {showDismissed ? 'Hide noted reminders' : 'Show noted reminders'}
              </button>
              <button
                type="button"
                onClick={onRestoreDismissed}
                className="inline-flex items-center gap-1 font-medium text-[#164E3F] hover:underline underline-offset-4"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Restore all</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
