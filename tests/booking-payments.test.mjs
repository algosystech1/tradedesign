import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {signature} from '../supabase/functions/coach-booking/payment.ts';

const fixtureKey='unit-test-fixture';
const sign=body=>createHmac('sha256',fixtureKey).update(body).digest('hex');

test('checkout signature binds order and payment IDs',async()=>{
 const payload='order_test|pay_test';
 assert.equal(await signature(payload,sign(payload),fixtureKey),true);
 assert.equal(await signature('order_changed|pay_test',sign(payload),fixtureKey),false);
 assert.equal(await signature('order_test|pay_changed',sign(payload),fixtureKey),false);
});
test('webhook verification binds exact raw JSON bytes, rejects empty and malformed signatures',async()=>{
 const raw='{"event":"payment.captured", "payload":{}}', sig=sign(raw);
 assert.equal(await signature(raw,sig,fixtureKey),true);
 assert.equal(await signature(JSON.stringify(JSON.parse(raw)),sig,fixtureKey),false);
 assert.equal(await signature(raw,sig,''),false);
 assert.equal(await signature(raw,'z'.repeat(64),fixtureKey),false);
});
