const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../src/js/human-chat.js'), 'utf8');
const start = source.indexOf('  function headerMarkup('), end = source.indexOf('\n  function messagesMarkup(', start);
assert.ok(start >= 0 && end > start);
const esc = value => String(value || '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const render = vm.runInNewContext(source.slice(start, end) + '; headerMarkup', { esc, firstName: value => value, initials: () => 'SP', avatar: () => '', endMarkup: () => '' });
const header = feedback => render({ data: { provider: 'alphastar', status: 'ended', visitorName: 'Synthetic Patient', feedback } });
test('skipped feedback is never presented as a negative review', () => {
  for (const feedback of [null, undefined, { rating: null, comment: '' }, { rating: '', comment: ' ' }]) assert.doesNotMatch(header(feedback), /human-chat-feedback|Not helpful|Helpful/);
});
test('comment-only feedback is neutral, escaped, and remains read-only', () => {
  const html = header({ rating: null, comment: '<script>Synthetic note</script>' });
  assert.match(html, /Patient feedback/); assert.match(html, /&lt;script&gt;/); assert.match(html, /read-only/); assert.doesNotMatch(html, /Not helpful|👍|👎|<script>/);
});
test('explicit positive and negative ratings retain their correct labels', () => {
  assert.match(header({ rating: 'up', comment: '' }), /👍 Helpful/); assert.match(header({ rating: 'down', comment: 'Synthetic concern' }), /👎 Not helpful/);
});
