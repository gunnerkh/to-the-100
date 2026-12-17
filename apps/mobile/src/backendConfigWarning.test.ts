import { backendConfigWarning } from './backendConfigWarning'

describe('backendConfigWarning (RF-98)', () => {
  it('warns when the URL is set without the publishable key, naming both variables and the old one', () => {
    const warning = backendConfigWarning('https://project.example', undefined)
    expect(warning).toContain('EXPO_PUBLIC_SUPABASE_URL')
    expect(warning).toContain('EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY')
    expect(warning).toContain('EXPO_PUBLIC_SUPABASE_ANON_KEY is no longer read')
    expect(backendConfigWarning('https://project.example', '')).toBe(warning)
  })

  it('prints no value', () => {
    expect(backendConfigWarning('https://secret-project-ref.example', undefined)).not.toContain('secret-project-ref')
  })

  it('is quiet when both or neither are set', () => {
    expect(backendConfigWarning('https://project.example', 'sb_publishable_test-key')).toBeNull()
    expect(backendConfigWarning(undefined, undefined)).toBeNull()
    expect(backendConfigWarning('', undefined)).toBeNull()
  })
})
