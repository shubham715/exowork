import assert from 'node:assert/strict';
import {test} from 'node:test';
import {parseTimestamp,upcomingInterviews,screeningAnswers} from '../../resources/js/pages/employer/employer-workflow-utils.mjs';
test('database schedules are UTC and offset timestamps keep their actual time',()=>{
 assert.equal(parseTimestamp('2026-12-04 09:00:00').toISOString(),'2026-12-04T09:00:00.000Z');
 assert.equal(parseTimestamp('2026-12-04T14:30:00+05:30').toISOString(),'2026-12-04T09:00:00.000Z');
 assert.equal(parseTimestamp(null),null);
});
test('upcoming schedules exclude past cancelled and completed interviews and sort by time',()=>{
 const rows=[{id:1,status:'scheduled',scheduled_at:'2026-12-03 09:00:00'},{id:2,status:'confirmed',scheduled_at:'2026-12-05 09:00:00'},{id:3,status:'cancelled',scheduled_at:'2026-12-05 10:00:00'},{id:4,status:'scheduled',scheduled_at:'2026-12-04 11:00:00'}];
 assert.deepEqual(upcomingInterviews(rows,new Date('2026-12-04T09:00:00Z')).map(r=>r.id),[4,2]);
});
test('malformed or legacy screening answers cannot crash the hiring table',()=>{
 assert.deepEqual(screeningAnswers('broken'),[]);assert.deepEqual(screeningAnswers('{}'),[]);assert.deepEqual(screeningAnswers(null),[]);
 assert.deepEqual(screeningAnswers('[{"question":"Shifts?","answer":"Yes"}]'),[{question:'Shifts?',answer:'Yes'}]);
});
