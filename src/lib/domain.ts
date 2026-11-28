import type {
  ContractType,
  MatchBreakdown,
  Permission,
  UserRole,
} from '../types/forssati';

export const ALL_ROLES: readonly UserRole[] = [
  'visitor',
  'candidate',
  'employer',
  'recruiter',
  'training_provider',
  'moderator',
  'support_agent',
  'content_manager',
  'analyst',
  'admin',
  'super_admin',
] as const;

export const SELF_REGISTERABLE_ROLES: readonly UserRole[] = [
  'candidate',
  'employer',
  'training_provider',
] as const;

export const PRIVILEGED_ROLES: readonly UserRole[] = [
  'moderator',
  'support_agent',
  'content_manager',
  'analyst',
  'admin',
  'super_admin',
] as const;

const ROLE_PERMISSIONS: Record<UserRole, readonly Permission[]> = {
  visitor: [],
  candidate: ['apply_job', 'manage_candidate_profile'],
  employer: ['publish_job', 'manage_company', 'search_public_candidates'],
  recruiter: ['publish_job', 'search_public_candidates'],
  training_provider: ['manage_training', 'issue_verified_certificate'],
  moderator: ['moderate_content', 'verify_companies', 'view_audit_logs'],
  support_agent: ['manage_support'],
  content_manager: ['manage_taxonomies'],
  analyst: ['view_analytics'],
  admin: [
    'moderate_content',
    'verify_companies',
    'manage_support',
    'manage_taxonomies',
    'view_analytics',
    'assign_roles',
    'view_audit_logs',
    'search_public_candidates',
  ],
  super_admin: [
    'apply_job',
    'manage_candidate_profile',
    'publish_job',
    'manage_company',
    'search_public_candidates',
    'manage_training',
    'issue_verified_certificate',
    'moderate_content',
    'verify_companies',
    'manage_support',
    'manage_taxonomies',
    'view_analytics',
    'assign_roles',
    'view_audit_logs',
    'manage_platform_settings',
  ],
};

export function hasPermission(roles: readonly UserRole[], permission: Permission): boolean {
  for (const role of roles) {
    const perms = ROLE_PERMISSIONS[role];
    if (perms && perms.includes(permission)) {
      return true;
    }
  }
  return false;
}

export function isPrivilegedRole(role: UserRole): boolean {
  return PRIVILEGED_ROLES.includes(role);
}

export function calculateCandidateProfileCompletion(input: {
  headline?: string;
  bio?: string;
  cityId?: string;
  skillsCount: number;
  educationCount: number;
  experienceCount: number;
  resumesCount: number;
  languagesCount: number;
}): { percentage: number; missingItems: string[] } {
  const checks: Array<{ key: string; weight: number; done: boolean }> = [
    { key: 'headline', weight: 15, done: Boolean(input.headline && input.headline.trim().length >= 4) },
    { key: 'bio', weight: 15, done: Boolean(input.bio && input.bio.trim().length >= 20) },
    { key: 'city', weight: 10, done: Boolean(input.cityId && input.cityId.trim().length > 0) },
    { key: 'skills', weight: 20, done: input.skillsCount >= 2 },
    { key: 'education', weight: 15, done: input.educationCount >= 1 },
    { key: 'experience', weight: 10, done: input.experienceCount >= 1 },
    { key: 'resume', weight: 10, done: input.resumesCount >= 1 },
    { key: 'languages', weight: 5, done: input.languagesCount >= 1 },
  ];

  let percentage = 0;
  const missingItems: string[] = [];
  for (const item of checks) {
    if (item.done) {
      percentage += item.weight;
    } else {
      missingItems.push(item.key);
    }
  }
  return { percentage, missingItems };
}

/**
 * Transparent, deterministic matching score (0-100):
 * - 50 pts: Skill overlap between candidate skills and required job skills
 * - 20 pts: City (20) or Region (10) match, or Remote eligibility (18)
 * - 15 pts: Contract type preference match (or 10 if candidate has no strict preference)
 * - 15 pts: Years of experience alignment
 */
export function computeTransparentJobMatch(
  candidate: {
    skills: string[];
    cityId: string;
    regionId: string;
    yearsExperience: number;
    preferredContract?: ContractType | '';
    openToRemote: boolean;
  },
  job: {
    skills: string[];
    cityId: string;
    regionId: string;
    isRemote: boolean;
    contractType: ContractType;
    experienceYearsMin: number;
  }
): MatchBreakdown {
  const normCandidateSkills = new Set(
    candidate.skills.map((s) => s.trim().toLowerCase()).filter(Boolean)
  );
  const normJobSkills = job.skills.map((s) => s.trim()).filter(Boolean);

  const matchedSkills: string[] = [];
  const missingSkills: string[] = [];
  for (const skill of normJobSkills) {
    if (normCandidateSkills.has(skill.toLowerCase())) {
      matchedSkills.push(skill);
    } else {
      missingSkills.push(skill);
    }
  }

  const skillsScore =
    normJobSkills.length === 0
      ? 35
      : Math.round((matchedSkills.length / normJobSkills.length) * 50);

  let locationScore = 0;
  if (candidate.cityId && candidate.cityId === job.cityId) {
    locationScore = 20;
  } else if (job.isRemote && candidate.openToRemote) {
    locationScore = 18;
  } else if (candidate.regionId && candidate.regionId === job.regionId) {
    locationScore = 10;
  }

  let contractScore = 8;
  if (!candidate.preferredContract) {
    contractScore = 10;
  } else if (candidate.preferredContract === job.contractType) {
    contractScore = 15;
  } else if (candidate.openToRemote && job.isRemote) {
    contractScore = 12;
  }

  let experienceScore = 15;
  if (job.experienceYearsMin > 0) {
    if (candidate.yearsExperience >= job.experienceYearsMin) {
      experienceScore = 15;
    } else {
      const gap = job.experienceYearsMin - candidate.yearsExperience;
      experienceScore = Math.max(0, 15 - gap * 5);
    }
  }

  const score = Math.min(100, skillsScore + locationScore + contractScore + experienceScore);

  return {
    score,
    skillsScore,
    locationScore,
    contractScore,
    experienceScore,
    matchedSkills,
    missingSkills,
    methodology: '50% skills overlap · 20% city/remote · 15% contract fit · 15% experience',
  };
}

export interface FileValidationResult {
  valid: boolean;
  reason?: string;
}

const MAX_CV_BYTES = 5 * 1024 * 1024; // 5 MB

export function validateResumeUploadMeta(input: {
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  headerBytes: Uint8Array;
}): FileValidationResult {
  if (input.sizeBytes <= 0 || input.sizeBytes > MAX_CV_BYTES) {
    return { valid: false, reason: 'File size must be between 1 byte and 5 MB.' };
  }

  const lowerName = input.originalName.toLowerCase();
  const isPdfExt = lowerName.endsWith('.pdf');
  const isDocxExt = lowerName.endsWith('.docx');

  if (!isPdfExt && !isDocxExt) {
    return { valid: false, reason: 'Only PDF and DOCX files are permitted.' };
  }

  const h = input.headerBytes;
  if (isPdfExt) {
    if (input.mimeType !== 'application/pdf') {
      return { valid: false, reason: 'Invalid MIME type for PDF.' };
    }
    // %PDF-
    const isPdfMagic = h.length >= 4 && h[0] === 0x25 && h[1] === 0x50 && h[2] === 0x44 && h[3] === 0x46;
    if (!isPdfMagic) {
      return { valid: false, reason: 'File header does not match PDF signature.' };
    }
    return { valid: true };
  }

  if (isDocxExt) {
    if (
      input.mimeType !==
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ) {
      return { valid: false, reason: 'Invalid MIME type for DOCX.' };
    }
    // PK\x03\x04 ZIP header for OOXML
    const isZipMagic = h.length >= 4 && h[0] === 0x50 && h[1] === 0x4b && h[2] === 0x03 && h[3] === 0x04;
    if (!isZipMagic) {
      return { valid: false, reason: 'File header does not match DOCX signature.' };
    }
    return { valid: true };
  }

  return { valid: false, reason: 'Unsupported file type.' };
}

export function canAccessPrivateResume(input: {
  requesterId: string;
  requesterRoles: readonly UserRole[];
  resumeOwnerId: string;
  hasAppliedToEmployerCompany: boolean;
}): boolean {
  if (input.requesterId === input.resumeOwnerId) {
    return true;
  }
  if (
    input.requesterRoles.includes('admin') ||
    input.requesterRoles.includes('super_admin') ||
    input.requesterRoles.includes('moderator')
  ) {
    return true;
  }
  if (
    (input.requesterRoles.includes('employer') || input.requesterRoles.includes('recruiter')) &&
    input.hasAppliedToEmployerCompany
  ) {
    return true;
  }
  return false;
}

export function isSafeHttpUrl(rawUrl: string): boolean {
  if (!rawUrl || !rawUrl.trim()) return true; // optional empty URL
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function validatePasswordStrength(password: string): { valid: boolean; reason?: string } {
  if (password.length < 8) {
    return { valid: false, reason: 'Password must be at least 8 characters.' };
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return { valid: false, reason: 'Password must contain at least one letter and one number.' };
  }
  return { valid: true };
}
