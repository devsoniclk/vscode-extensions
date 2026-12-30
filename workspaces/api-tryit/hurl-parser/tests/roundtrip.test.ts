import { apiCollectionToHurl, parseHurlCollection } from '../src';
import type { ApiCollection } from '@wso2/api-tryit-core';

// Deterministic generator so a failure is reproducible from the seed in the message.
function makeRandom(seed: number): () => number {
	let s = seed >>> 0;
	return () => {
		s = (s * 1664525 + 1013904223) >>> 0;
		return s / 0x100000000;
	};
}

const LINE_SHAPES = [
	'X-One: 1',
	'{{key}}: value',
	'X\\#Trace: yes',
	'`code`',
	'plain text',
	'# not a comment',
	'a: b: c',
	'  indented: yes',
	'',
	'{{name replace "\\\\d" "x"}}: v',
	'```json',
	'```',
	'{{name replace ":" "-"}}: v',
	'`oneline body`',
];

function collectionWith(body: string): ApiCollection {
	return {
		id: 'c-rt',
		name: 'Collection',
		folders: [],
		rootItems: [{
			id: 'r-rt',
			name: 'r',
			request: {
				id: 'r-rt',
				name: 'r',
				method: 'POST',
				url: 'https://example.com/x',
				queryParameters: [],
				headers: [],
				assertions: [],
				body,
			} as never,
			assertions: [],
		}],
	};
}

describe('body round-trip property', () => {
	it('preserves exact payload whitespace and escape sequences', () => {
		for (const body of ['X-One: 1', 'X-One: 1\n', '  padded  ', '\n', '\\n', 'line\r\nnext', 'file,example.txt;', '`hello`', 'GET https://example.com/y\nHTTP 200']) {
			const output = apiCollectionToHurl(collectionWith(body));
			expect(parseHurlCollection(output).rootItems?.[0]?.request.body).toBe(body);
		}
	});
	it('preserves the real trailing newline of a multiline Hurl body', () => {
		const input = ['POST https://example.com/x', '```', 'X-One: 1', '```'].join('\n');
		expect(parseHurlCollection(input).rootItems?.[0]?.request.body).toBe('X-One: 1\n');
	});
	it('returns every generated body unchanged', () => {
		const random = makeRandom(20261216);
		const failures: string[] = [];
		for (let i = 0; i < 400; i += 1) {
			const lineCount = 1 + Math.floor(random() * 4);
			const lines: string[] = [];
			for (let j = 0; j < lineCount; j += 1) {
				lines.push(LINE_SHAPES[Math.floor(random() * LINE_SHAPES.length)]);
			}
			const body = lines.join('\n');
			const expected = body;
			if (!body.length) {
				continue;
			}
			let actual: string | undefined;
			try {
				actual = parseHurlCollection(apiCollectionToHurl(collectionWith(body))).rootItems?.[0]?.request.body;
			} catch (e) {
				actual = `threw: ${(e as Error).message}`;
			}
			const acceptable = actual === expected;
			if (!acceptable) {
				failures.push(`body=${JSON.stringify(body)} expected=${JSON.stringify(expected)} actual=${JSON.stringify(actual)}`);
			}
		}
		expect(failures.slice(0, 8)).toEqual([]);
	});
});
