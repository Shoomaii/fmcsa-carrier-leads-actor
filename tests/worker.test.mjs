import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../worker/index.mjs';

async function preview(t, rows, query = '') {
  t.mock.method(globalThis, 'fetch', async () => Response.json(rows));
  const response = await worker.fetch(new Request('https://example.test/api/new-registrations' + query), {});
  assert.equal(response.status, 200);
  return (await response.json()).leads;
}

test('a blank primary field does not hide a cell number or second officer', async t => {
  const leads = await preview(t, [
    { dot_number: '1', phone: '  ', cell_phone: '5125550101', company_officer_1: ' ', company_officer_2: 'Alex' },
    { dot_number: '2', phone: ' ', cell_phone: ' ', email_address: '  ' },
    { dot_number: '3', phone: '5125550102', cell_phone: '5125550103' },
  ]);
  assert.deepEqual(leads.map(r => [r.dotNumber, r.phone, r.officerName]), [
    ['1', '(512) 555-0101', 'Alex'], ['3', '(512) 555-0102', ''],
  ]);
});

test('only explicitly reported zeros meet a maximum fleet size of zero', async t => {
  const rows = [null, ' ', '', '0', 0, '5'].map((value, i) => ({
    dot_number: String(i + 1), power_units: value, total_drivers: value, email_address: 'a@example.test',
  }));
  const leads = await preview(t, rows, '?maxPowerUnits=0');
  assert.deepEqual(leads.map(r => r.dotNumber), ['4', '5']);
});

test('missing fleet and driver counts remain unknown in an unfiltered preview', async t => {
  const [row] = await preview(t, [
    { dot_number: '7', power_units: ' ', total_drivers: null, email_address: 'a@example.test' },
  ]);
  assert.equal(row.powerUnits, null);
  assert.equal(row.drivers, null);
});
