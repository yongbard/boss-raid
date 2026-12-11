import { expect, test } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const DIR = fileURLToPath(new URL('../public/art/items/', import.meta.url));
const svgs = () => (existsSync(DIR) ? readdirSync(DIR).filter(f => f.endsWith('.svg')) : []);

test('아이템 SVG 는 모두 viewBox 0 0 96 96, </svg> 로 끝나고, 외부 참조·스크립트 없음', () => {
  for (const f of svgs()) {
    const s = readFileSync(DIR + f, 'utf8');
    expect(s, f).toMatch(/<svg[^>]*viewBox="0 0 96 96"/);
    expect(s.trim().endsWith('</svg>'), f).toBe(true);
    expect(s, f).not.toMatch(/href="(https?:|\/\/)|<script|<image/);
  }
});

test('물약 5개 그림이 있다', () => {
  for (const id of ['hp', 'mana', 'cleanse', 'shield', 'rage']) expect(existsSync(`${DIR}${id}.svg`), id).toBe(true);
});
