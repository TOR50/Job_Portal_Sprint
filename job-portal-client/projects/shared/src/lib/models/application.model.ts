export type ApplicationStatus = 'Submitted' | 'Reviewed' | 'Shortlisted' | 'Rejected' | 'Withdrawn';

export interface Application {
  id: string;
  jobId: string;
  jobTitle?: string;      // not in backend entity — enriched by frontend if needed
  companyName?: string;   // not in backend entity — enriched by frontend if needed
  jobSeekerId: string;
  applicantName?: string; // not in backend entity
  coverLetter?: string;
  status: ApplicationStatus;
  appliedAt: string;
  updatedAt: string;
  resumeId?: string;
  phoneNumber?: string;
  jobSeekerEmail?: string;
}

export interface CreateApplicationRequest {
  jobId: string;
  coverLetter?: string;
  email: string;
  phoneNumber: string;
  resumeId: string;
}

export interface UpdateApplicationStatusRequest {
  newStatus: ApplicationStatus;
}
