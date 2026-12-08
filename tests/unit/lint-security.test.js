import { describe, it, expect } from 'vitest';
import { ESLint } from 'eslint';

// Proves the SPEC section 10 bans are enforced by the lint config.
const eslint = new ESLint({ overrideConfigFile: 'eslint.config.js' });
const lint = async (code) => {
  const [result] = await eslint.lintText(code, { filePath: 'src/probe.js' });
  return result.messages.map((m) => m.ruleId);
};

describe('ESLint security bans', () => {
  const banned = {
    innerHTML: 'document.body.innerHTML = "x";',
    outerHTML: 'document.body.outerHTML = "x";',
    insertAdjacentHTML: 'document.body.insertAdjacentHTML("beforeend", "x");',
    'document.write': 'document.write("x");',
    eval: 'eval("1");',
    'new Function': 'new Function("return 1");',
  };
  for (const [name, code] of Object.entries(banned)) {
    it(`bans ${name}`, async () => {
      const rules = await lint(code);
      expect(
        rules.some((r) => ['no-restricted-syntax', 'no-eval', 'no-new-func'].includes(r)),
      ).toBe(true);
    });
  }
  it('allows textContent', async () => {
    expect(await lint('document.body.textContent = "x";')).toEqual([]);
  });
});
