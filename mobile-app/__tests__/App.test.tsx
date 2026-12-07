/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import App from '../App';

jest.mock('expo-location', () => ({
  Accuracy: { Balanced: 3 },
  requestForegroundPermissionsAsync: jest.fn(async () => ({ status: 'denied' })),
  getCurrentPositionAsync: jest.fn(async () => null),
}));

beforeEach(() => {
  (global as any).fetch = jest.fn(() =>
    Promise.resolve({
      ok: true,
      json: () => Promise.resolve({ zones: [], vessels: [] }),
    })
  );
});

afterEach(() => {
  jest.restoreAllMocks();
});

test('renders SeaSense onboarding correctly', async () => {
  let tree: ReactTestRenderer.ReactTestRenderer | undefined;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(<App />);
  });
  const json = JSON.stringify(tree?.toJSON());
  expect(json).toContain('Fisherman Registration');
  await ReactTestRenderer.act(async () => {
    tree?.unmount();
  });
}, 20000);
