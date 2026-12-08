import { describe, it, expect } from 'vitest'
import { CRM_MOTION, TAP_FEEDBACK } from '../styles/crmMotionTokens'
import { getAppSurface, isCrmSurface } from './appSurface'

describe('appSurface and crmMotionTokens', () => {
  it('defaults to erp surface when not on crm subdomain', () => {
    expect(getAppSurface()).toBe('erp')
    expect(isCrmSurface()).toBe(false)
  })

  it('defines Apple HIG spring and timing presets', () => {
    expect(CRM_MOTION.springResponsive.type).toBe('spring')
    expect(CRM_MOTION.springHeavy.type).toBe('spring')
    expect(TAP_FEEDBACK.whileTap.scale).toBe(0.97)
  })
})
