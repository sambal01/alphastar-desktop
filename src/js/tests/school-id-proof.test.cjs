'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const smpe = require('../smpe');
const proof = require('../../../backend/test/helpers/school-id');
const base = { id: 'synthetic', userId: 'synthetic-patient', examinationType: 'smape', patientSubmitted: true, recordType: 'patient_medical_record', personalBackground: { firstName: 'Synthetic', lastName: 'Patient' }, medicalHistory: {}, medicalHistoryDetails: {}, physicalAssessment: {}, schoolIdPhoto: proof };
test('authorized form rendering shows school-ID proof separately from the medical PDF and preserves it in snapshots', () => {
  const html = smpe.recordFormHtml(base);
  assert.match(html, /School ID proof of student status/); assert.match(html, /alt="Submitted school ID"/); assert.ok(html.includes(proof));
  assert.equal(smpe.formSnapshot(base).schoolIdPhoto, proof);
  const pdf = smpe.buildPdfHtml({ record: base, templateDataUrl: 'data:image/png;base64,AAA=' });
  assert.ok(!pdf.includes(proof));
});
test('missing, remote, oversized, malformed and non-student proof never renders an image or active markup', () => {
  for (const schoolIdPhoto of [undefined, 'https://example.invalid/id.png', 'data:image/svg+xml;base64,AAAA', '" onerror="alert(1)', 'data:image/png;base64,' + 'A'.repeat(580000)]) {
    assert.doesNotMatch(smpe.recordFormHtml({ ...base, schoolIdPhoto }), /class="smpe-school-id"/);
  }
  assert.doesNotMatch(smpe.recordFormHtml({ ...base, examinationType: 'mape' }), /class="smpe-school-id"/);
});
