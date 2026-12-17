export type ResumeTemplate = 'Classic' | 'Modern' | 'Minimal' | 'Creative';
export type SkillLevel = 'Beginner' | 'Intermediate' | 'Expert';

export interface EducationEntry {
  id?: string;
  institution: string;
  degree: string;
  fieldOfStudy?: string;
  startDate: string;
  endDate?: string;
  current: boolean;
}

export interface ExperienceEntry {
  id?: string;
  company: string;
  jobTitle: string;
  description?: string;
  startDate: string;
  endDate?: string;
  current: boolean;
}

export interface SkillEntry {
  id?: string;
  name: string;
  level?: SkillLevel;
}

export interface ProjectEntry {
  id?: string;
  name: string;
  description?: string;
  url?: string;
}

export interface Resume {
  id: string;
  ownerId: string;
  title: string;
  summary?: string;
  templateId: ResumeTemplate;
  certifications?: string[];
  educations: EducationEntry[];
  experiences: ExperienceEntry[];
  skills: SkillEntry[];
  projects: ProjectEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface ResumeTemplate_Info {
  templateId: ResumeTemplate;
  displayName: string;
}
