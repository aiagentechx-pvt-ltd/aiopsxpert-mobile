/**
 * @format
 */

import 'react-native';
import React from 'react';
import App from '../App';

// Note: import explicitly to use the types shipped with jest. `jest` itself is
// used from the global — jest.mock() is hoisted above imports, so an imported
// binding would not be initialised yet inside the factory.
import {it} from '@jest/globals';

// Note: test renderer must be required after react-native.
import renderer, {act} from 'react-test-renderer';

// App fetches the signed-in user's menu permissions on mount. Stub IAM so the
// smoke test never reaches the network.
jest.mock('../src/api/iam-client', () => ({
  AuthenticationsClient: {
    getMyMenus: jest.fn(async () => ({status: false, data: null})),
  },
}));

it('renders correctly', async () => {
  let tree: renderer.ReactTestRenderer | undefined;

  // App's mount effect is async (restore auth context, then fetch menus). Flush
  // it inside act() — otherwise the test finishes first and the effect resolves
  // against a torn-down Jest environment.
  await act(async () => {
    tree = renderer.create(<App />);
  });
  await act(async () => {});

  tree?.unmount();
});
