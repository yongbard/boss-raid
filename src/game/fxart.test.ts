import { expect, test } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { FX_ART } from './tone';

const DIR = fileURLToPath(new URL('../public/art/fx/', import.meta.url));
const svgs = () => (existsSync(DIR) ? readdirSync(DIR).filter(f => f.endsWith('.svg')) : []);

test('효과 SVG 는 viewBox 가 있고 </svg> 로 끝나며 외부 참조·스크립트 없음', () => {
  for (const f of svgs()) {
    const s = readFileSync(DIR + f, 'utf8');
    expect(s, f).toMatch(/<svg[^>]*viewBox="0 0 \d+ \d+"/);
    expect(s.trim().endsWith('</svg>'), f).toBe(true);
    expect(s, f).not.toMatch(/href="(https?:|\/\/)|<script|<image/);
  }
});

test('FX_ART 의 모든 이름에 그림이 있다', () => {
  expect(FX_ART.length).toBeGreaterThan(0);
  for (const n of FX_ART) expect(existsSync(`${DIR}${n}.svg`), n).toBe(true);
});
