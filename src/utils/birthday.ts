import { FamilyMember } from '../types/family';

export interface UpcomingBirthday {
  member: FamilyMember;
  nextBirthdayDate: Date;
  daysUntil: number;
  isToday: boolean;
  turningAge: number;
  formattedDate: string;
  monthLabel: string;
  countdownLabel: string;
  notificationKey: string;
  urgency: 'today' | 'soon' | 'upcoming' | 'later';
}

export interface UpcomingGraduation {
  member: FamilyMember;
  targetDate: Date;
  daysUntil: number;
  isToday: boolean;
  title: string;
  formattedDate: string;
  countdownLabel: string;
  notificationKey: string;
}

function parseLocalDate(dateStr: string): { year: number; month: number; day: number } {
  const [y, m, d] = dateStr.split('-').map((n) => parseInt(n, 10));
  return {
    year: Number.isFinite(y) ? y : 1990,
    month: Number.isFinite(m) ? m - 1 : 0,
    day: Number.isFinite(d) ? d : 1,
  };
}

export function formatBirthDateFull(birthDateStr: string): string {
  const { year, month, day } = parseLocalDate(birthDateStr);
  const date = new Date(year, month, day);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function calculateAge(birthDateStr: string, referenceDate: Date = new Date()): number {
  const { year, month, day } = parseLocalDate(birthDateStr);
  let age = referenceDate.getFullYear() - year;
  const mDiff = referenceDate.getMonth() - month;
  if (mDiff < 0 || (mDiff === 0 && referenceDate.getDate() < day)) {
    age -= 1;
  }
  return Math.max(0, age);
}

function formatRelativeCountdown(daysUntil: number): string {
  if (daysUntil <= 0) return 'Today';
  if (daysUntil === 1) return 'Tomorrow';
  if (daysUntil < 14) return `In ${daysUntil} days`;
  if (daysUntil <= 45) return `In ${Math.round(daysUntil / 7)} weeks`;
  const months = Math.round(daysUntil / 30.4);
  return months === 1 ? 'In 1 month' : `In ${months} months`;
}

export function getUpcomingBirthdays(
  members: FamilyMember[],
  referenceDate: Date = new Date(),
): UpcomingBirthday[] {
  const today = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
  );

  const list = members
    .filter((m) => Boolean(m.birthDate))
    .map((member) => {
      const { year: birthYear, month, day } = parseLocalDate(member.birthDate);
      let targetYear = today.getFullYear();

      const getCandidate = (yr: number) => {
        const candidate = new Date(yr, month, day);
        if (month === 1 && day === 29 && candidate.getMonth() !== 1) {
          return new Date(yr, 1, 28);
        }
        return candidate;
      };

      let nextBirthdayDate = getCandidate(targetYear);
      if (nextBirthdayDate.getTime() < today.getTime()) {
        targetYear += 1;
        nextBirthdayDate = getCandidate(targetYear);
      }

      const msPerDay = 1000 * 60 * 60 * 24;
      const daysUntil = Math.round((nextBirthdayDate.getTime() - today.getTime()) / msPerDay);
      const isToday = daysUntil === 0;
      const turningAge = Math.max(0, targetYear - birthYear);

      const formattedDate = nextBirthdayDate.toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
      });
      const monthLabel = nextBirthdayDate.toLocaleDateString('en-US', {
        month: 'short',
      });

      let urgency: UpcomingBirthday['urgency'] = 'later';
      if (isToday) urgency = 'today';
      else if (daysUntil <= 14) urgency = 'soon';
      else if (daysUntil <= 45) urgency = 'upcoming';

      const notificationKey = `${member.id}-${targetYear}`;

      return {
        member,
        nextBirthdayDate,
        daysUntil,
        isToday,
        turningAge,
        formattedDate,
        monthLabel,
        countdownLabel: formatRelativeCountdown(daysUntil),
        notificationKey,
        urgency,
      };
    });

  return list.sort((a, b) => a.daysUntil - b.daysUntil);
}

export function getUpcomingGraduations(
  members: FamilyMember[],
  referenceDate: Date = new Date(),
): UpcomingGraduation[] {
  const today = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
  );
  const msPerDay = 1000 * 60 * 60 * 24;

  const list: UpcomingGraduation[] = [];
  members.forEach((member) => {
    if (!member.graduationDate || !member.graduationTitle) return;
    const { year, month, day } = parseLocalDate(member.graduationDate);
    const targetDate = new Date(year, month, day);
    // Show if graduation month is current month or in the future
    const endOfGradMonth = new Date(year, month + 1, 0);
    if (endOfGradMonth.getTime() < today.getTime()) return;

    const rawDays = Math.round((targetDate.getTime() - today.getTime()) / msPerDay);
    const isToday = rawDays === 0;
    const daysUntil = Math.max(0, rawDays);
    const formattedDate = targetDate.toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    });

    list.push({
      member,
      targetDate,
      daysUntil,
      isToday,
      title: member.graduationTitle,
      formattedDate,
      countdownLabel: rawDays < 0 ? 'This month' : formatRelativeCountdown(daysUntil),
      notificationKey: `grad-${member.id}-${year}-${month + 1}`,
    });
  });

  return list.sort((a, b) => a.daysUntil - b.daysUntil);
}

export function downloadBirthdayICS(item: UpcomingBirthday): void {
  const { member, nextBirthdayDate, turningAge } = item;
  const pad = (n: number) => String(n).padStart(2, '0');
  const startStr = `${nextBirthdayDate.getFullYear()}${pad(nextBirthdayDate.getMonth() + 1)}${pad(
    nextBirthdayDate.getDate(),
  )}`;

  const nextDay = new Date(
    nextBirthdayDate.getFullYear(),
    nextBirthdayDate.getMonth(),
    nextBirthdayDate.getDate() + 1,
  );
  const endStr = `${nextDay.getFullYear()}${pad(nextDay.getMonth() + 1)}${pad(nextDay.getDate())}`;

  const summary = `${member.name}'s Birthday (Turning ${turningAge})`;
  const description = `Family reminder for ${member.name} (${member.role}). Favorite memory: ${member.favoriteMemory}`;

  const icsContent = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Family Archive//Birthday Reminder//EN',
    'BEGIN:VEVENT',
    `UID:${item.notificationKey}@familyarchive.local`,
    `DTSTART;VALUE=DATE:${startStr}`,
    `DTEND;VALUE=DATE:${endStr}`,
    `SUMMARY:${summary}`,
    `DESCRIPTION:${description.replace(/\n/g, ' ')}`,
    'BEGIN:VALARM',
    'TRIGGER:-P1D',
    'ACTION:DISPLAY',
    `DESCRIPTION:Reminder: ${summary} is tomorrow!`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${member.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-birthday.ics`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function downloadGraduationICS(item: UpcomingGraduation): void {
  const { member, targetDate, title } = item;
  const pad = (n: number) => String(n).padStart(2, '0');
  const startStr = `${targetDate.getFullYear()}${pad(targetDate.getMonth() + 1)}${pad(
    targetDate.getDate(),
  )}`;

  const nextDay = new Date(
    targetDate.getFullYear(),
    targetDate.getMonth(),
    targetDate.getDate() + 1,
  );
  const endStr = `${nextDay.getFullYear()}${pad(nextDay.getMonth() + 1)}${pad(nextDay.getDate())}`;

  const summary = `${member.name} — ${title}`;
  const description = `Upcoming graduation celebration for ${member.name} (${title}, ${item.formattedDate}).`;

  const icsContent = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Family Archive//Graduation Reminder//EN',
    'BEGIN:VEVENT',
    `UID:${item.notificationKey}@familyarchive.local`,
    `DTSTART;VALUE=DATE:${startStr}`,
    `DTEND;VALUE=DATE:${endStr}`,
    `SUMMARY:${summary}`,
    `DESCRIPTION:${description.replace(/\n/g, ' ')}`,
    'BEGIN:VALARM',
    'TRIGGER:-P7D',
    'ACTION:DISPLAY',
    `DESCRIPTION:Reminder: ${summary} is coming up!`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${member.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-graduation.ics`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
