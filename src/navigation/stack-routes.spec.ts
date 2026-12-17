import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { STACK_ROUTES } from './stack-routes';

/**
 * Regression: screens navigated to route names that no navigator registered
 * ('TaskExecution', 'PartsIndent', 'QrScanner', 'ReviewScreen', ...), so the
 * mechanic flow (open a task, check in, execute, request parts) was
 * unreachable and taps silently did nothing.
 *
 * Every literal navigation.navigate('X') in the app must target a registered
 * stack route. (Tab names are built at runtime from IAM menus and are reached
 * through notification-target.ts, not literals.)
 */

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {return sourceFiles(path);}
    return /\.(ts|tsx)$/.test(name) && !/\.spec\.tsx?$/.test(name) ? [path] : [];
  });
}

const SRC = join(__dirname, '..');
const APP = join(SRC, '..', 'App.tsx');

const navigateTargets = [...sourceFiles(SRC), APP].flatMap((file) =>
  // navigation.navigate('X', ...) and local helpers such as goTo('X', ...).
  [...readFileSync(file, 'utf8').matchAll(/(?:navigation\.navigate|\bgoTo)\(\s*'([A-Za-z]+)'/g)].map((m) => ({
    file: file.replace(SRC, 'src'),
    route: m[1],
  })),
);

describe('stack navigation routes', () => {
  it('finds the navigate() calls it is meant to guard', () => {
    expect(navigateTargets.map((t) => t.route)).toEqual(expect.arrayContaining(['TaskExecution', 'PartsIndent']));
  });

  it('registers every route name the app navigates to', () => {
    const registered = new Set<string>(Object.values(STACK_ROUTES));
    const missing = navigateTargets.filter((t) => !registered.has(t.route));

    expect(missing).toEqual([]);
  });
});
