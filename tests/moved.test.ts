import { expect, it } from 'vitest';
import { movedTo } from '../site/lib/moved.ts';

it.each([
  ['/alerts/tpto-psa-00000042', '', '/alerts?id=TPTO-PSA-00000042'],
  ['/alerts/tpto-psa-00000042.html', '?stage=4', '/alerts?id=TPTO-PSA-00000042&stage=4'],
  ['/stages/4/2025', '', '/stages/4?year=2025'],
  ['/alerts/anything-else', '', null],
  ['/stages/4/2025/extra', '', null],
  ['/nope', '', null],
])('sends %s%s to %s', (path, search, expected) => {
  expect(movedTo(path, search)).toBe(expected);
});
