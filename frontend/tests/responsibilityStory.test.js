import test from 'node:test';
import assert from 'node:assert/strict';
import {responsibilityStory} from '../src/lib/responsibilityStory.js';

test('story preserves journal source records and separates statements from event descriptions',()=>{
  const raw={id:'e1',kind:'committed_customer_transition',observedAt:'2026-11-05T04:30:00Z',value:{initiator:'rider',reason:'The pickup road is blocked.'}};
  const result=responsibilityStory({case:{caseType:'RIDER_CANCELLATION'},evidence:{timeline:[raw],completeness:{complete:false,missing:['routing']}}});
  assert.equal(result.timeline[0].raw,raw);
  assert.equal(result.timeline[0].by,'Rider');
  assert.equal(result.timeline[0].time,'10:00 AM');
  assert.equal(result.statements[0].body,raw.value.reason);
  assert.equal(result.hasGaps,true);
});
test('unknown evidence does not fabricate statements, dates, missing details, or an AI verdict',()=>{
  const result=responsibilityStory({case:{},evidence:{timeline:[{kind:'some_event',value:{status:'pending'}}]}});
  assert.equal(result.statements.length,0);
  assert.equal(result.timeline[0].by,'Booking record');
  assert.equal(result.timeline[0].time,'Time not recorded');
  assert.equal(result.hasGaps,false);
  assert.equal(result.completenessKnown,false);
  assert.equal(result.aiOutcome,'No AI suggestion saved');
});
test('AI explanation stays bound to its own saved assessment and human reviews remain separate',()=>{
  const result=responsibilityStory({case:{},analysis:{envelope:{summary:'A different production suggestion'}},shadowResult:{classification:'NEEDS_REVIEW'},adminReview:{decision:'WAIVE',reason:'Verified road closure.'},finalDecision:{outcome:'FINAL_WAIVED'}});
  assert.equal(result.model.envelope,null);
  assert.equal(result.aiSummary.includes('different production'),false);
  assert.equal(result.decisions.length,1);
  assert.equal(result.decisions[0].reason,'Verified road closure.');
});
test('missing or malformed collections are safe and duplicate statements are not repeated',()=>{
  const result=responsibilityStory({case:{},evidence:{timeline:{},chronology:[{actor:'driver',statement:'Saved account'}],driverStatement:'Saved account',contradictions:null}});
  assert.equal(result.timeline.length,1);
  assert.deepEqual(result.conflicts,[]);
  assert.equal(result.statements.length,1);
  const empty=responsibilityStory({case:{},evidence:{timeline:{}}});
  assert.equal(empty.timeline.length,0);
});
test('an event summary is not presented as a quotation from the person involved',()=>{
  const result=responsibilityStory({case:{},evidence:{driverStatement:'The saved driver statement.',timeline:[{actor:'driver',summary:'The driver accepted the booking.'},{value:{initiator:'rider'},summary:'A system event summary.'}]}});
  assert.deepEqual(result.statements.map(item=>item.body),['The saved driver statement.']);
  assert.equal(result.timeline[0].body,'The driver accepted the booking.');
});

test('account messages keep the saved event order and distinguish system text from statements', () => {
  const result = responsibilityStory({ evidence: {
    driverStatement: 'Vehicle issue.',
    timeline: [
      { actor: 'system', value: { message: 'Ride record opened.' } },
      { actor: 'driver', value: { reason: 'Vehicle issue.' } },
      { actor: 'driver', summary: 'Replacement driver requested.' },
      { actor: 'rider', statement: 'I am at the pickup point.' },
      { actor: 'driver', value: { reason: 'Vehicle issue.' } },
      { kind: 'ride_accepted' },
    ],
  } });
  assert.deepEqual(result.accountMessages.map(({ role, body }) => [role, body]), [
    ['System', 'Ride record opened.'],
    ['Driver', 'Vehicle issue.'],
    ['System', 'Replacement driver requested.'],
    ['Rider', 'I am at the pickup point.'],
  ]);
  assert.equal(result.statements.length, 2);
});

test('review visuals use saved booking facts and known evidence coverage', () => {
  const bookingId = 'fixture-booking';
  const expectedPickupAt = '2026-11-05T04:30:00Z';
  const reachedAt = '2026-11-05T04:36:00Z';
  const direct = { source: `booking:${bookingId}`, basis: 'direct', availability: 'available' };
  const booking = { ...direct, category: 'booking', value: { bookingId, pickup: 'Central Station', drop: 'City Hall' } };
  const assignment = { ...direct, category: 'assignment', value: { expectedPickupAt, reachedAt } };
  const completeness = { requiredCategories: ['booking', 'assignment', 'location'], missing: ['location'], unavailable: [], complete: false };
  const result = responsibilityStory({ case: { bookingId }, evidence: { timeline: [booking, assignment], completeness } });
  assert.deepEqual(result.route, { pickup: 'Central Station', drop: 'City Hall' });
  assert.equal(result.pickupTiming.expectedLabel, 'Expected pickup');
  assert.equal(result.pickupTiming.deltaMs, 6 * 60_000);
  assert.deepEqual(result.coverage, { saved: 2, total: 3 });

  const ambiguous = responsibilityStory({ case: { bookingId }, evidence: { timeline: [assignment, assignment] } });
  assert.equal(ambiguous.pickupTiming, null);
  assert.equal(ambiguous.coverage, null);
  assert.equal(responsibilityStory({ case: { bookingId }, evidence: { timeline: [{ ...assignment, basis: 'derived' }] } }).pickupTiming, null);
});
