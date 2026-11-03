'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
test('all desktop PDF/Excel actions and native dialog titles consistently use Export wording', () => {
  const app = fs.readFileSync(path.join(__dirname, '../src/app.js'), 'utf8');
  assert.doesNotMatch(app, /Download Excel|Download PDF|Download filtered|View & Download|`Download \$\{label\}`|"Download " \+ label/);
  assert.match(app, /data-smpe-pdf><i[^>]+><\/i> Export to PDF<\/button>/);
  assert.match(app, /`Export to \$\{label\}`/);assert.match(app, /"Export to " \+ label/);
  for (const [file, expected] of [['smpe-pdf.js', '"Export " + smpe.formMeta(input.record).label + " to PDF"'], ['system-logs-export.js', 'Export System Logs to'], ['smpe-history-export.js', '"Export " + input.examinationType.toUpperCase() + " History to "'], ['appointment-history-export.js', 'Export Home Service History to']]) {
    const source = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
    assert.ok(source.includes(expected), file);assert.doesNotMatch(source, /title:\s*["`']Download/);
  }
});
