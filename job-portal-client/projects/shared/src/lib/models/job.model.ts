export type JobType = 'FullTime' | 'PartTime' | 'Contract' | 'Remote';
export type ModerationStatus = 'Pending' | 'Approved' | 'Flagged';

export interface Job {
  id: string;
  title: string;
  description: string;
  location: string;
  locations?: string[];
  jobType: JobType;
  salaryMin?: number;
  salaryMax?: number;
  companyId: string;
  // companyName comes from Elasticsearch index or Company navigation property
  companyName?: string;
  company?: { id: string; name: string; description?: string; website?: string; logoUrl?: string };
  // backend uses postedByRecruiterId
  postedByRecruiterId?: string;
  recruiterId?: string; // alias
  moderationStatus: ModerationStatus;
  createdAt: string;
  updatedAt: string;
  applicationCount?: number;
}

export interface Company {
  id: string;
  name: string;
  description?: string;
  website?: string;
  logoUrl?: string;
  createdAt: string;
}

export interface CompanyReview {
  id: string;
  companyId: string;
  reviewerId: string;
  rating: number;
  comment?: string;
  isApproved: boolean;
  createdAt: string;
}

export interface CreateJobRequest {
  title: string;
  description: string;
  location: string;
  locations?: string[];
  jobType: JobType;
  salaryMin?: number;
  salaryMax?: number;
  companyName: string;
}
