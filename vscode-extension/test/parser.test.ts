import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { SvgOutlineParser } from '../src/SvgOutlineParser';
const parser = new SvgOutlineParser();
test('nested SVG and unnamed nodes preserve source ranges', () => {
  const source = '<svg>\n<g id="outer"><g id="inner"><rect id="r"/><text>hi</text></g></g>\n</svg>';
  const root = parser.parse(source)[0], inner = root.children[0].children[0];
  assert.equal(root.name, 'svg'); assert.equal(inner.name, 'g#inner');
  assert.equal(inner.children[0].name, 'rect#r'); assert.equal(inner.children[1].name, 'text');
  assert.equal(source.slice(inner.children[0].start, inner.children[0].selectionEnd), '<rect');
  assert.ok(root.end >= inner.end && inner.end >= inner.children[1].end);
});
test('edits update the parsed outline and incomplete XML never throws', () => {
  assert.equal(parser.parse('<svg><rect id="one"/></svg>')[0].children[0].name, 'rect#one');
  assert.equal(parser.parse('<svg><rect id="two"/></svg>')[0].children[0].name, 'rect#two');
  for (const source of ['<svg><rect', '<svg><g></svg>', '', '<html/>', '<svg><text>&bad;</text></svg>']) assert.deepEqual(parser.parse(source), []);
});
test('quoted delimiters and self closing elements locate correctly', () => {
  const source = `<svg><g id="a>b"><rect id="r"/></g><circle/></svg>`;
  const root = parser.parse(source)[0];
  assert.equal(root.children[0].name, 'g#a>b'); assert.equal(root.children[1].name, 'circle');
});
