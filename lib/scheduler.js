import { resources } from '../data/sampleData';

const overlaps = (a, b) => a.start < b.end && b.start < a.end;
const isFree = (resource, start, end) => resource.free.some(([from, to]) => from <= start && to >= end);

export function validateTimetable(schedule) {
  const conflicts = [];
  for (let i = 0; i < schedule.length; i++) {
    for (let j = i + 1; j < schedule.length; j++) {
      const a = schedule[i], b = schedule[j];
      if (!overlaps(a, b)) continue;
      if (a.faculty === b.faculty) conflicts.push(`${a.faculty} has two classes at ${a.time}.`);
      if (a.className === b.className) conflicts.push(`${a.className} has two classes at ${a.time}.`);
      if (a.room === b.room) conflicts.push(`${a.room} is assigned to two classes at ${a.time}.`);
    }
  }
  return { valid: conflicts.length === 0, conflicts };
}

function resourceBusy(schedule, field, name, target) {
  return schedule.some(item => item.id !== target.id && item[field] === name && overlaps(item, target));
}

export function repairSchedule(currentSchedule, disruption) {
  const schedule = currentSchedule.map(item => ({ ...item }));
  const affected = schedule.filter(item => {
    if (disruption.type === 'faculty') return item.faculty.toLowerCase() === disruption.resource.toLowerCase() && item.start >= disruption.from;
    if (disruption.type === 'room' || disruption.type === 'lab') return item.room.toLowerCase() === disruption.resource.toLowerCase() && item.start >= disruption.from;
    return false;
  });
  if (!affected.length) return { ok: false, message: `No classes were found for ${disruption.resource} from ${disruption.from}:00 onward. Check the resource name and time.` };

  const changes = [];
  for (const target of affected) {
    let repaired = false;
    if (disruption.type === 'faculty') {
      const candidates = resources.faculty.filter(person => person.name !== disruption.resource && person.qualifiedFor.includes(target.subject) && isFree(person, target.start, target.end) && !resourceBusy(schedule, 'faculty', person.name, target));
      for (const person of candidates) {
        const trial = schedule.map(item => item.id === target.id ? { ...item, faculty: person.name, changed: true } : item);
        const check = validateTimetable(trial);
        if (check.valid) {
          Object.assign(target, { faculty: person.name, changed: true });
          changes.push({ className: target.className, subject: target.subject, time: target.time, oldFaculty: disruption.resource, newFaculty: person.name, room: target.room, reason: `${person.name} is available during this period and is marked eligible for ${target.subject}.` });
          repaired = true; break;
        }
      }
    } else {
      const isLab = target.type === 'lab' || disruption.type === 'lab';
      const roomCandidates = resources.rooms.filter(room => room.name !== disruption.resource && (!isLab || room.kind === 'lab'));
      // Try the original period first. If no suitable room is free, look for a
      // later period where both the room and the original faculty are available.
      const possibleSlots = [
        { start: target.start, end: target.end },
        ...[10, 11, 12].filter(start => start !== target.start).map(start => ({ start, end: start + 1 }))
      ];
      for (const slot of possibleSlots) {
        if (slot.start < target.start) continue;
        const movedTarget = { ...target, ...slot };
        if (resourceBusy(schedule, 'faculty', target.faculty, movedTarget)) continue;
        if (schedule.some(item => item.id !== target.id && item.className === target.className && overlaps(item, movedTarget))) continue;
        for (const room of roomCandidates) {
          if (!isFree(room, slot.start, slot.end) || resourceBusy(schedule, 'room', room.name, movedTarget)) continue;
          const newTime = `${slot.start > 12 ? slot.start - 12 : slot.start}–${slot.end > 12 ? slot.end - 12 : slot.end}`;
          const trial = schedule.map(item => item.id === target.id ? { ...item, ...slot, time: newTime, room: room.name, changed: true } : item);
          if (validateTimetable(trial).valid) {
            Object.assign(target, { ...slot, time: newTime, room: room.name, changed: true });
            changes.push({ className: target.className, subject: target.subject, time: newTime, oldTime: target.time, oldRoom: disruption.resource, newRoom: room.name, faculty: target.faculty, reason: `${room.name} and ${target.faculty} are both available during ${newTime}; the lab was moved to this period. ${isLab ? 'A laboratory room is preserved.' : ''}` });
            repaired = true; break;
          }
        }
        if (repaired) break;
      }
    }
    if (!repaired) return { ok: false, message: `No valid replacement is available for ${target.className} – ${target.subject} (${target.time}). The timetable was not changed for this disruption.`, affected: affected.map(x => x.id), changes: [] };
  }
  const validation = validateTimetable(schedule);
  if (!validation.valid) return { ok: false, message: 'A clash was detected during validation. No changes were saved.', conflicts: validation.conflicts, changes: [] };
  return { ok: true, schedule, affected: affected.map(x => x.id), changes, message: `${changes.length} class${changes.length === 1 ? '' : 'es'} successfully rescheduled. All clash checks passed.` };
}
