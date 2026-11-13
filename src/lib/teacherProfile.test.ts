import { describe, it, expect } from 'vitest';
import { validateSocialUrl, validateSocialLinks, validatePhotoUrl, parseSocialLinks } from './teacherProfile';

describe('validateSocialUrl', () => {
  it('rejects javascript: URLs', () => {
    expect(validateSocialUrl('facebook', 'javascript:alert(1)')).not.toBeNull();
    expect(validateSocialUrl('website', 'javascript:alert(1)')).not.toBeNull();
  });
  it('rejects http:// (non-https)', () => {
    expect(validateSocialUrl('facebook', 'http://facebook.com/page')).not.toBeNull();
  });
  it('rejects lookalike hosts', () => {
    expect(validateSocialUrl('facebook', 'https://evil.com/facebook.com')).not.toBeNull();
    expect(validateSocialUrl('facebook', 'https://facebook.com.evil.com')).not.toBeNull();
    expect(validateSocialUrl('facebook', 'https://notfacebook.com')).not.toBeNull();
  });
  it('accepts valid facebook URLs', () => {
    expect(validateSocialUrl('facebook', 'https://www.facebook.com/mhmd.mhmd.bdalnby.878018')).toBeNull();
    expect(validateSocialUrl('facebook', 'https://facebook.com/somepage')).toBeNull();
    expect(validateSocialUrl('facebook', 'https://m.facebook.com/somepage')).toBeNull();
    expect(validateSocialUrl('facebook', 'https://fb.com/somepage')).toBeNull();
  });
  it('enforces per-platform hosts', () => {
    expect(validateSocialUrl('telegram', 'https://t.me/mido')).toBeNull();
    expect(validateSocialUrl('telegram', 'https://facebook.com/mido')).not.toBeNull();
    expect(validateSocialUrl('whatsapp', 'https://wa.me/20100')).toBeNull();
    expect(validateSocialUrl('whatsapp', 'https://t.me/x')).not.toBeNull();
    expect(validateSocialUrl('youtube', 'https://youtu.be/abc')).toBeNull();
    expect(validateSocialUrl('x', 'https://x.com/mido')).toBeNull();
    expect(validateSocialUrl('website', 'https://mido.example.com')).toBeNull();
  });
  it('rejects unknown platforms', () => {
    expect(validateSocialUrl('myspace', 'https://myspace.com/x')).not.toBeNull();
  });
});

describe('validateSocialLinks / validatePhotoUrl / parseSocialLinks', () => {
  it('validates arrays and skips empty rows', () => {
    expect(validateSocialLinks([{ platform: 'facebook', url: '' }])).toBeNull();
    expect(validateSocialLinks([{ platform: 'facebook', url: 'https://facebook.com.evil.com' }])).not.toBeNull();
    expect(validateSocialLinks(Array(11).fill({ platform: 'x', url: 'https://x.com/a' }))).not.toBeNull();
  });
  it('validates photo_url', () => {
    expect(validatePhotoUrl('/news.png')).toBeNull();
    expect(validatePhotoUrl('https://cdn.example.com/a.png')).toBeNull();
    expect(validatePhotoUrl('//evil.com/x.png')).not.toBeNull();
    expect(validatePhotoUrl('javascript:alert(1)')).not.toBeNull();
    expect(validatePhotoUrl('data:image/png;base64,x')).not.toBeNull();
  });
  it('parseSocialLinks drops non-https entries', () => {
    const out = parseSocialLinks([
      { platform: 'facebook', url: 'https://facebook.com/a' },
      { platform: 'x', url: 'http://x.com/a' },
      { platform: 'x', url: 'javascript:alert(1)' },
      'garbage',
    ]);
    expect(out).toHaveLength(1);
    expect(out[0].platform).toBe('facebook');
  });
});
