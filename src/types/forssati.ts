export type Locale = 'ar' | 'fr' | 'en';

export type UserRole =
  | 'visitor'
  | 'candidate'
  | 'employer'
  | 'recruiter'
  | 'training_provider'
  | 'moderator'
  | 'support_agent'
  | 'content_manager'
  | 'analyst'
  | 'admin'
  | 'super_admin';

export type Permission =
  | 'apply_job'
  | 'manage_candidate_profile'
  | 'publish_job'
  | 'manage_company'
  | 'search_public_candidates'
  | 'manage_training'
  | 'issue_verified_certificate'
  | 'moderate_content'
  | 'verify_companies'
  | 'manage_support'
  | 'manage_taxonomies'
  | 'view_analytics'
  | 'assign_roles'
  | 'view_audit_logs'
  | 'manage_platform_settings';

export type ContractType =
  | 'full_time'
  | 'part_time'
  | 'temporary'
  | 'seasonal'
  | 'internship'
  | 'remote'
  | 'public_sector';

export type JobStatus = 'pending_moderation' | 'published' | 'rejected' | 'expired' | 'archived';

export type ApplicationStatus =
  | 'submitted'
  | 'under_review'
  | 'shortlisted'
  | 'interview_scheduled'
  | 'offer_extended'
  | 'rejected'
  | 'withdrawn';

export type VisibilityMode = 'public' | 'applied_only' | 'hidden';

export interface UserSession {
  id: string;
  email: string;
  fullName: string;
  locale: Locale;
  emailVerified: boolean;
  mfaEnabled: boolean;
  roles: UserRole[];
  companyId?: string | null;
  providerId?: string | null;
}

export interface Region {
  id: string;
  code: string;
  nameAr: string;
  nameFr: string;
  nameEn: string;
}

export interface City {
  id: string;
  regionId: string;
  nameAr: string;
  nameFr: string;
  nameEn: string;
}

export interface JobCategory {
  id: string;
  slug: string;
  nameAr: string;
  nameFr: string;
  nameEn: string;
  jobCount?: number;
}

export interface Skill {
  id: string;
  slug: string;
  nameAr: string;
  nameFr: string;
  nameEn: string;
}

export interface Company {
  id: string;
  name: string;
  slug: string;
  sector: string;
  cityId: string;
  cityName?: string;
  regionName?: string;
  website?: string | null;
  iceNumber?: string | null;
  rcNumber?: string | null;
  descriptionAr: string;
  descriptionFr: string;
  descriptionEn: string;
  verified: boolean;
  verificationStatus: 'unverified' | 'pending' | 'verified' | 'rejected';
  employeeCount?: string;
  isDemo?: boolean;
  openJobsCount?: number;
  createdAt: string;
}

export interface JobListing {
  id: string;
  companyId: string;
  companyName: string;
  companyVerified: boolean;
  categoryId: string;
  categoryName?: string;
  regionId: string;
  regionName?: string;
  cityId: string;
  cityName?: string;
  titleAr: string;
  titleFr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionFr: string;
  descriptionEn: string;
  contractType: ContractType;
  sectorType: 'private' | 'public';
  isRemote: boolean;
  experienceYearsMin: number;
  salaryMinMad?: number | null;
  salaryMaxMad?: number | null;
  status: JobStatus;
  expiresAt: string;
  isDemo: boolean;
  skills: string[];
  createdAt: string;
  isSaved?: boolean;
  hasApplied?: boolean;
}

export interface MatchBreakdown {
  score: number;
  skillsScore: number;
  locationScore: number;
  contractScore: number;
  experienceScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  methodology: string;
}

export interface CandidateProfileData {
  userId: string;
  fullName: string;
  headline: string;
  bio: string;
  cityId: string;
  regionId: string;
  yearsExperience: number;
  preferredContract: ContractType | '';
  openToRemote: boolean;
  languages: string[];
  portfolioUrl: string;
  visibilityMode: VisibilityMode;
  skills: string[];
  education: Array<{
    id: string;
    institution: string;
    degree: string;
    fieldOfStudy: string;
    startYear: number;
    endYear?: number | null;
  }>;
  experiences: Array<{
    id: string;
    companyName: string;
    roleTitle: string;
    startDate: string;
    endDate?: string | null;
    description: string;
  }>;
  resumes: Array<{
    id: string;
    originalName: string;
    mimeType: string;
    sizeBytes: number;
    isDefault: boolean;
    createdAt: string;
  }>;
  certificates: Array<{
    id: string;
    title: string;
    issuer: string;
    issuedAt: string;
    verifiedProvider: boolean;
  }>;
}

export interface TrainingCourse {
  id: string;
  providerId: string;
  providerName: string;
  providerVerified: boolean;
  category: string;
  cityId?: string | null;
  cityName?: string;
  deliveryMode: 'online' | 'in_person' | 'hybrid';
  titleAr: string;
  titleFr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionFr: string;
  descriptionEn: string;
  isFree: boolean;
  priceMad: number;
  durationWeeks: number;
  issuesCertificate: boolean;
  status: 'published' | 'pending' | 'archived';
  isDemo: boolean;
  createdAt: string;
}

export interface GigTask {
  id: string;
  posterId: string;
  posterName: string;
  category: string;
  cityId: string;
  cityName?: string;
  titleAr: string;
  titleFr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionFr: string;
  descriptionEn: string;
  budgetMad: number;
  durationLabel: string;
  status: 'open' | 'in_progress' | 'completed' | 'closed';
  isDemo: boolean;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  link?: string | null;
  isRead: boolean;
  createdAt: string;
}

export type PageRoute =
  | 'home'
  | 'jobs'
  | 'job-detail'
  | 'companies'
  | 'company-detail'
  | 'academy'
  | 'course-detail'
  | 'gigs'
  | 'ai'
  | 'about'
  | 'contact'
  | 'faq'
  | 'privacy'
  | 'terms'
  | 'cookies'
  | 'safety'
  | 'signin'
  | 'signup'
  | 'verify-email'
  | 'reset-password'
  | 'candidate-dashboard'
  | 'employer-dashboard'
  | 'provider-dashboard'
  | 'admin-dashboard';
