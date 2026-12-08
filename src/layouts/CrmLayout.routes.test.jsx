import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

describe('CRM Lead Groups Navigation & Routing', () => {
  it('links Lead Groups sidebar item to /lead-ops/groups and aliases /crm/lead-groups', () => {
    const layoutSrc = fs.readFileSync(
      path.resolve(__dirname, 'CrmLayout.jsx'),
      'utf-8'
    );
    const appSrc = fs.readFileSync(
      path.resolve(__dirname, '../App.jsx'),
      'utf-8'
    );

    expect(layoutSrc).toContain("to: '/lead-ops/groups', label: 'Lead Groups'");
    expect(appSrc).toContain('path="/lead-ops/groups"');
    expect(appSrc).toContain('path="/crm/lead-groups"');
  });
});
