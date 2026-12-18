import { expect, it } from 'vitest';
import { policyBody } from './Privacy';

it('extracts the policy body from the published page', () => {
  expect(policyBody).toContain('Grievance redressal');
  expect(policyBody).not.toMatch(/<main>|<\/main>|<h1>|<style>/);
});
