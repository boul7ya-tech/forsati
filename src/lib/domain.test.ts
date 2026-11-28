import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCandidateProfileCompletion,
  canAccessPrivateResume,
  computeTransparentJobMatch,
  hasPermission,
  isPrivilegedRole,
  isSafeHttpUrl,
  validatePasswordStrength,
  validateResumeUploadMeta,
} from './domain';

test('RBAC prevents privilege escalation for candidate and visitor roles', () => {
  assert.equal(hasPermission(['visitor'], 'apply_job'), false);
  assert.equal(hasPermission(['candidate'], 'apply_job'), true);
  assert.equal(hasPermission(['candidate'], 'assign_roles'), false);
  assert.equal(hasPermission(['employer'], 'verify_companies'), false);
  assert.equal(hasPermission(['moderator'], 'moderate_content'), true);
  assert.equal(hasPermission(['moderator'], 'assign_roles'), false);
  assert.equal(hasPermission(['admin'], 'assign_roles'), true);
  assert.equal(hasPermission(['super_admin'], 'manage_platform_settings'), true);
  assert.equal(isPrivilegedRole('candidate'), false);
  assert.equal(isPrivilegedRole('admin'), true);
});

test('Transparent job match computes deterministic weighted breakdown', () => {
  const result = computeTransparentJobMatch(
    {
      skills: ['TypeScript', 'React', 'SQL'],
      cityId: 'city-casablanca',
      regionId: 'reg-casa-settat',
      yearsExperience: 3,
      preferredContract: 'full_time',
      openToRemote: true,
    },
    {
      skills: ['TypeScript', 'React', 'Node.js', 'Docker'],
      cityId: 'city-casablanca',
      regionId: 'reg-casa-settat',
      isRemote: false,
      contractType: 'full_time',
      experienceYearsMin: 2,
    }
  );

  // 2/4 skills = 25, exact city = 20, exact contract = 15, exp >= min = 15 => 75
  assert.equal(result.skillsScore, 25);
  assert.equal(result.locationScore, 20);
  assert.equal(result.contractScore, 15);
  assert.equal(result.experienceScore, 15);
  assert.equal(result.score, 75);
  assert.deepEqual(result.matchedSkills, ['TypeScript', 'React']);
  assert.deepEqual(result.missingSkills, ['Node.js', 'Docker']);
});

test('Candidate profile completion indicator reflects filled sections accurately', () => {
  const empty = calculateCandidateProfileCompletion({
    headline: '',
    bio: '',
    cityId: '',
    skillsCount: 0,
    educationCount: 0,
    experienceCount: 0,
    resumesCount: 0,
    languagesCount: 0,
  });
  assert.equal(empty.percentage, 0);
  assert.equal(empty.missingItems.length, 8);

  const full = calculateCandidateProfileCompletion({
    headline: 'Développeur Full-Stack',
    bio: 'Experienced web engineer based in Casablanca building scalable applications.',
    cityId: 'city-casablanca',
    skillsCount: 4,
    educationCount: 1,
    experienceCount: 2,
    resumesCount: 1,
    languagesCount: 2,
  });
  assert.equal(full.percentage, 100);
  assert.deepEqual(full.missingItems, []);
});

test('Resume upload validation rejects spoofed extensions, oversized files, and invalid magic bytes', () => {
  const pdfMagic = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]);
  const exeMagic = new Uint8Array([0x4d, 0x5a, 0x90, 0x00]);

  assert.equal(
    validateResumeUploadMeta({
      originalName: 'cv.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 120_000,
      headerBytes: pdfMagic,
    }).valid,
    true
  );

  assert.equal(
    validateResumeUploadMeta({
      originalName: 'malware.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 120_000,
      headerBytes: exeMagic,
    }).valid,
    false
  );

  assert.equal(
    validateResumeUploadMeta({
      originalName: 'huge.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 6 * 1024 * 1024,
      headerBytes: pdfMagic,
    }).valid,
    false
  );
});

test('Private resume access requires ownership, applied employer relationship, or moderator/admin role', () => {
  assert.equal(
    canAccessPrivateResume({
      requesterId: 'cand-1',
      requesterRoles: ['candidate'],
      resumeOwnerId: 'cand-1',
      hasAppliedToEmployerCompany: false,
    }),
    true
  );

  assert.equal(
    canAccessPrivateResume({
      requesterId: 'emp-1',
      requesterRoles: ['employer'],
      resumeOwnerId: 'cand-1',
      hasAppliedToEmployerCompany: false,
    }),
    false
  );

  assert.equal(
    canAccessPrivateResume({
      requesterId: 'emp-1',
      requesterRoles: ['employer'],
      resumeOwnerId: 'cand-1',
      hasAppliedToEmployerCompany: true,
    }),
    true
  );
});

test('URL safety check blocks javascript: and data: schemes', () => {
  assert.equal(isSafeHttpUrl('https://forssati.ma/portfolio'), true);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpUrl('data:text/html,<script>alert(1)</script>'), false);
});

test('Password strength rejects weak passwords', () => {
  assert.equal(validatePasswordStrength('12345').valid, false);
  assert.equal(validatePasswordStrength('abcdefgh').valid, false);
  assert.equal(validatePasswordStrength('Forssati2026').valid, true);
});
