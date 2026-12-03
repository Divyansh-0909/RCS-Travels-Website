import { formatRecordDate, recordEntryHeading, recordScalar } from './responsibilityPresentation.js';
import { responsibilityInspectionModel } from './responsibilityInspection.js';

const object = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {};
const list = value => Array.isArray(value) ? value : [];
const text = (...values) => values.find(value => typeof value === 'string' && value.trim())?.trim() ?? '';
export function storyRole(value) {
  if (typeof value !== 'string') return null;
  const role = value.toLowerCase().split(':')[0];
  return ['driver', 'captain'].includes(role) ? 'Driver' : ['rider', 'customer'].includes(role) ? 'Rider' : null;
}
function entryRole(entry) {
  const value = object(entry.value);
  return storyRole(entry.actor) || storyRole(value.initiator) || storyRole(value.actor) || storyRole(value.actorRole);
}
function narrative(value) {
  if (typeof value === 'string') return value;
  const record = object(value);
  return text(record.statement, record.summary, record.description, record.reason, record.note, record.text);
}
function statement(value) {
  if (typeof value === 'string') return value.trim();
  const record = object(value);
  return text(record.statement, record.reason, record.text);
}
const eventNames = {
  ride_accepted: 'Ride accepted',
  driver_cancellation_recorded: 'Cancellation recorded',
  committed_customer_transition: 'Rider update recorded',
  persisted_notification_delivery: 'Notification delivery',
  persisted_route_observation: 'Route observation',
  location_snapshot_at_incident: 'Location snapshot',
  booking_state_at_driver_cancellation: 'Booking at cancellation',
  booking_state_at_customer_transition: 'Booking at rider update',
  assigned_driver_at_cancellation: 'Driver at cancellation',
};

function rideFacts(entries, bookingId, scheduled) {
  if (typeof bookingId !== 'string' || !bookingId) return { route: null, pickupTiming: null };
  const savedBooking = entries.filter(entry => entry?.source === `booking:${bookingId}`
    && entry.basis === 'direct' && entry.availability === 'available');
  const routeEntry = savedBooking.find(entry => entry.category === 'booking' && entry.value?.bookingId === bookingId);
  const pickup = text(routeEntry?.value?.pickup);
  const drop = text(routeEntry?.value?.drop);
  const route = pickup || drop ? { pickup, drop } : null;

  const assignments = savedBooking.filter(entry => entry.category === 'assignment');
  if (assignments.length !== 1) return { route, pickupTiming: null };
  const { reachedAt, expectedPickupAt } = object(assignments[0].value);
  const reached = formatRecordDate(reachedAt, 'reachedAt');
  const expected = scheduled?.time ? scheduled : formatRecordDate(expectedPickupAt, 'expectedPickupAt');
  const pickupTiming = reached?.time && expected?.time ? {
    expected, reached, expectedLabel: scheduled?.time ? 'Scheduled pickup' : 'Expected pickup',
    deltaMs: Date.parse(reached.dateTime) - Date.parse(expected.dateTime),
  } : null;
  return { route, pickupTiming };
}

function evidenceCoverage(completeness) {
  const required = new Set(list(completeness.requiredCategories));
  if (!required.size || typeof completeness.complete !== 'boolean'
    || !Array.isArray(completeness.missing) || !Array.isArray(completeness.unavailable)) return null;
  const absent = new Set([...completeness.missing, ...completeness.unavailable]);
  const saved = [...required].filter(category => !absent.has(category)).length;
  if (completeness.complete !== (saved === required.size)) return null;
  return { saved, total: required.size };
}

export function responsibilityStory(context) {
  const evidence = object(context?.evidence), record = object(context?.case);
  const rawEvents = [evidence.timeline, evidence.chronology, evidence.events].find(Array.isArray) ?? [];
  const timeline = rawEvents.map((raw, index) => {
    const entry = object(raw), heading = recordEntryHeading(entry, index, 'timeline');
    const date = heading?.timeKey ? formatRecordDate(entry[heading.timeKey], heading.timeKey) : null;
    return { raw, id: text(entry.id) || `event-${index}`, title: eventNames[entry.kind] || heading?.title || `Saved event ${index + 1}`,
      body: narrative(entry) || narrative(entry.value),
      category: entry.category, unavailable: Boolean(entry.availability && entry.availability !== 'available'),
      by: entryRole(entry) || 'Booking record', at: date?.dateTime, date: date?.date,
      time: date?.time?.replace(/:\d{2}(?:\.\d+)? (?=[AP]M)/, ' ').replace(/ IST$/, '') || 'Time not recorded' };
  });
  const statements = [];
  function addStatement(role, value, id) {
    const body = statement(value);
    if (!body) return null;
    const existing = statements.find(item => item.role === role && item.body === body);
    if (existing) return existing;
    const account = { role, body, id };
    statements.push(account);
    return account;
  }
  addStatement('Driver', evidence.driverStatement, 'driver-statement');
  addStatement('Rider', evidence.riderStatement, 'rider-statement');
  const eventMessages = [];
  const includedStatements = new Set();
  for (const [index, raw] of rawEvents.entries()) {
    const entry = object(raw), value = object(entry.value);
    const role = entryRole(entry);
    const account = role && addStatement(role, statement(entry) || value, `statement-${index}`);
    if (account && !includedStatements.has(account)) {
      eventMessages.push(account);
      includedStatements.add(account);
    }
    const body = text(entry.message, value.message, !account && timeline[index].body);
    if (body && body !== account?.body) {
      eventMessages.push({ role: 'System', body, id: `system-message-${index}` });
    }
  }
  // Statements without a matching journal event have no position in the saved timeline.
  const accountMessages = [...statements.filter(item => !includedStatements.has(item)), ...eventMessages];
  const completeness = object(evidence.completeness);
  const missing = [...list(completeness.missing), ...list(completeness.unavailable)];
  const hasGaps = completeness.complete === false || missing.length > 0;
  const scheduled = formatRecordDate(record.scheduledAt ?? evidence.scheduledAt, 'scheduledAt');
  const model = responsibilityInspectionModel(context || {});
  const envelope = object(model.envelope);
  const decisions = [['Human review', context?.adminReview], ['Appeal review', context?.appealReview]]
    .filter(([, value]) => value).map(([title, value]) => ({title, value,
      outcome: recordScalar(value.decision ?? value.outcome ?? value.classification, value.decision || value.outcome ? 'outcome' : 'classification'),
      reason: text(value.reason), date: formatRecordDate(value.reviewedAt ?? value.createdAt ?? value.decidedAt, 'reviewedAt')}));
  const decisionHistory = [
    ...decisions,
    ...[
      ['Initial decision', context?.provisionalDecision, 'decidedAt', 'decision'],
      ['Appeal submitted', context?.appeal, 'submittedAt', 'status'],
      ['Final decision', context?.finalDecision, 'finalizedAt', 'outcome'],
    ].filter(([, value]) => value).map(([title, value, timeKey, outcomeKey]) => ({
      title, value, date: formatRecordDate(value[timeKey], timeKey),
      outcome: value[outcomeKey] == null ? null : recordScalar(value[outcomeKey], outcomeKey),
    })),
  ].sort((a, b) => (a.date ? Date.parse(a.date.dateTime) : Infinity) - (b.date ? Date.parse(b.date.dateTime) : Infinity));
  return {record, evidence, timeline, statements, accountMessages, missing, requiredCategories: list(completeness.requiredCategories), hasGaps, completenessKnown: typeof completeness.complete === 'boolean',
    coverage: evidenceCoverage(completeness), ...rideFacts(rawEvents, record.bookingId ?? evidence.bookingId, scheduled),
    conflicts: list(evidence.contradictions), decisions, decisionHistory, model,
    issue: recordScalar(record.caseType, 'caseType'),
    reason: text(evidence.reportedReason) || rawEvents.map(entry => narrative(object(entry).value)).find(Boolean) || '',
    scheduled,
    opened: formatRecordDate(record.createdAt ?? record.occurredAt, 'createdAt'),
    aiOutcome: model.envelope ? (envelope.recommendation === 'NEEDS_REVIEW' ? 'A human review is needed.' : envelope.recommendation ? recordScalar(envelope.recommendation, 'recommendation') : 'Suggestion recorded') : 'No AI suggestion saved',
    aiSummary: text(envelope.summary) || (model.envelope ? 'Open the saved assessment for more details.' : 'Review the available records and make your own decision.'),
  };
}
