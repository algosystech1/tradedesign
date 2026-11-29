import test from 'node:test';
import assert from 'node:assert/strict';
import {monthCells,sampleSlots} from '../dist/booking.js';

test('calendar aligns a leap February to a Monday-first week',()=>{
 const days=monthCells('2024-02');assert.deepEqual(days.slice(0,4),[null,null,null,'2024-02-01']);assert.equal(days.at(-1),'2024-02-29');
});
test('demo slots respect Indian midnight and include evening/weekend sessions',()=>{
 const slots=sampleSlots(new Date('2026-11-27T20:00:00Z'));
 assert.ok(slots.every(s=>s.starts_at>='2026-11-29'&&s.sample));
 assert.ok(slots.some(s=>s.minutes===60));assert.ok(slots.some(s=>s.starts_at.includes('18:00')));
 assert.equal(new Set(slots.map(s=>s.id)).size,slots.length);
});
// Supply two concurrently competing free slots on an isolated Supabase staging database.
test('database prevents concurrent reservations for an overlapping time window',{skip:!process.env.TEST_BOOKING_ENDPOINT||!process.env.TEST_SLOT_A||!process.env.TEST_SLOT_B},async()=>{
 const info={name:'Test Learner',email:'race@example.invalid',mobile:'9999999999',topic:'Options fundamentals',experience:'Beginner',requirements:'Concurrency check'};
 const reserve=slot=>fetch(process.env.TEST_BOOKING_ENDPOINT,{method:'POST',headers:{'Content-Type':'application/json',apikey:process.env.TEST_SUPABASE_ANON_KEY,Authorization:'Bearer '+process.env.TEST_SUPABASE_ANON_KEY},body:JSON.stringify({action:'book',slot,info,consent:true})});
 const results=await Promise.all([reserve(process.env.TEST_SLOT_A),reserve(process.env.TEST_SLOT_B)]);
 assert.deepEqual(results.map(x=>x.status).sort(),[200,400]);
 assert.match((await results.find(x=>!x.ok).json()).error,/Slot unavailable/);
});
