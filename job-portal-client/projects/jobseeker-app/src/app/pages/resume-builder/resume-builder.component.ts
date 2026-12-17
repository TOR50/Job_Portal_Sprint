import { Component, inject, signal, OnInit } from '@angular/core';
import { RouterLink, ActivatedRoute, Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { ToastService } from '@shared';
import { Resume, EducationEntry, ExperienceEntry, SkillEntry, ProjectEntry } from '@shared';

type TemplateType = 'Classic' | 'Modern' | 'Minimal' | 'Creative';

@Component({
  selector: 'app-resume-builder',
  standalone: true,
  imports: [RouterLink, FormsModule],
  template: `
    <div class="pb-20">
      <!-- Header -->
      <div class="flex items-center justify-between mb-6">
        <div>
          <h1 class="text-2xl font-bold text-content">{{ isEdit() ? 'Edit Resume' : 'Create Resume' }}</h1>
          @if (isDirty()) {
            <p class="text-xs text-amber-600 mt-0.5">● Unsaved changes</p>
          }
        </div>
        <a routerLink="/resumes" class="text-sm text-content-secondary hover:text-content">← Back to Resumes</a>
      </div>

      <!-- Template selector -->
      <div class="flex gap-3 mb-6 overflow-x-auto pb-2">
        @for (tpl of templates; track tpl.value) {
          <button
            (click)="selectTemplate(tpl.value)"
            [class.border-primary]="selectedTemplate() === tpl.value"
            [class.bg-primary/5]="selectedTemplate() === tpl.value"
            class="flex-shrink-0 border-2 border-border rounded-xl p-3 w-32 text-center hover:border-primary/40 transition-colors"
          >
            <!-- Template mini-preview -->
            <div class="w-full h-20 rounded mb-2 overflow-hidden relative"
              [style.background]="tpl.value === 'Modern' || tpl.value === 'Creative' ? '#3D0C11' : '#F5F5F0'">
              @if (tpl.value === 'Classic') {
                <div class="p-2">
                  <div class="h-2 bg-[#3D0C11] rounded w-3/4 mb-1"></div>
                  <div class="h-1 bg-gray-300 rounded w-full mb-2"></div>
                  <div class="h-1 bg-gray-200 rounded w-5/6 mb-1"></div>
                  <div class="h-1 bg-gray-200 rounded w-4/6 mb-1"></div>
                  <div class="h-1 bg-gray-200 rounded w-5/6"></div>
                </div>
              } @else if (tpl.value === 'Modern') {
                <div class="flex h-full">
                  <div class="w-1/3 bg-[#3D0C11] p-1.5">
                    <div class="h-1.5 bg-white/80 rounded w-full mb-1"></div>
                    <div class="h-1 bg-white/40 rounded w-3/4 mb-2"></div>
                    <div class="h-1 bg-white/40 rounded w-full mb-0.5"></div>
                    <div class="h-1 bg-white/40 rounded w-5/6"></div>
                  </div>
                  <div class="flex-1 p-1.5">
                    <div class="h-1.5 bg-gray-400 rounded w-3/4 mb-1"></div>
                    <div class="h-1 bg-gray-200 rounded w-full mb-0.5"></div>
                    <div class="h-1 bg-gray-200 rounded w-5/6"></div>
                  </div>
                </div>
              } @else if (tpl.value === 'Minimal') {
                <div class="p-2">
                  <div class="h-2.5 bg-gray-700 rounded w-2/3 mb-2"></div>
                  <div class="h-px bg-gray-300 w-full mb-2"></div>
                  <div class="flex gap-2 mb-1">
                    <div class="h-1 bg-gray-300 rounded w-1/4"></div>
                    <div class="h-1 bg-gray-200 rounded flex-1"></div>
                  </div>
                  <div class="flex gap-2">
                    <div class="h-1 bg-gray-300 rounded w-1/4"></div>
                    <div class="h-1 bg-gray-200 rounded flex-1"></div>
                  </div>
                </div>
              } @else {
                <div class="bg-[#3D0C11] p-2 h-full">
                  <div class="h-2 bg-white/90 rounded w-3/4 mb-1"></div>
                  <div class="h-1 bg-white/50 rounded w-full mb-2"></div>
                  <div class="h-1 bg-white/30 rounded w-5/6 mb-0.5"></div>
                  <div class="h-1 bg-white/30 rounded w-4/6"></div>
                </div>
              }
            </div>
            <p class="text-xs font-semibold text-content">{{ tpl.label }}</p>
            @if (selectedTemplate() === tpl.value) {
              <p class="text-[10px] text-primary mt-0.5">✓ Selected</p>
            }
          </button>
        }
      </div>

      <!-- Two-panel layout -->
      <div class="grid grid-cols-1 lg:grid-cols-[3fr_2fr] gap-6">
        <!-- Left: Form panel -->
        <div class="space-y-4">
          <!-- Basic Info -->
          <div class="bg-white border border-border rounded-xl p-5">
            <h2 class="text-sm font-bold uppercase tracking-widest text-content-muted mb-4">Basic Info</h2>
            <div class="space-y-3">
              <div>
                <label class="block text-sm font-medium text-content mb-1" for="resumeTitle">Resume Title *</label>
                <input id="resumeTitle" type="text" [(ngModel)]="form.title" (ngModelChange)="markDirty()"
                  placeholder="e.g. Senior Frontend Engineer"
                  class="w-full border border-border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20" />
              </div>
              <div>
                <label class="block text-sm font-medium text-content mb-1" for="summary">Summary</label>
                <textarea id="summary" [(ngModel)]="form.summary" (ngModelChange)="markDirty()" maxlength="500" rows="3"
                  placeholder="Brief professional summary..."
                  class="w-full border border-border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 resize-none"></textarea>
                <p class="text-xs text-content-muted text-right">{{ form.summary.length || 0 }}/500</p>
              </div>
            </div>
          </div>

          <!-- Education -->
          <div class="bg-white border border-border rounded-xl p-5">
            <div class="flex items-center justify-between mb-4">
              <h2 class="text-sm font-bold uppercase tracking-widest text-content-muted">Education</h2>
              <button (click)="addEducation()" class="text-xs text-primary border border-primary rounded px-2.5 py-1 hover:bg-primary/5">+ Add</button>
            </div>
            @for (edu of form.education; track $index; let i = $index) {
              <div class="border border-border rounded-lg p-4 mb-3">
                <div class="flex justify-end mb-2">
                  <button (click)="removeEducation(i)" class="text-xs text-red-500 hover:text-red-700">Remove</button>
                </div>
                <div class="grid grid-cols-2 gap-3">
                  <div>
                    <label class="block text-xs font-medium text-content-secondary mb-1">Institution</label>
                    <input type="text" [(ngModel)]="edu.institution" (ngModelChange)="markDirty()" class="w-full border border-border rounded px-2.5 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary/20" />
                  </div>
                  <div>
                    <label class="block text-xs font-medium text-content-secondary mb-1">Degree</label>
                    <input type="text" [(ngModel)]="edu.degree" (ngModelChange)="markDirty()" class="w-full border border-border rounded px-2.5 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary/20" />
                  </div>
                  <div>
                    <label class="block text-xs font-medium text-content-secondary mb-1">Field of Study</label>
                    <input type="text" [(ngModel)]="edu.field" (ngModelChange)="markDirty()" class="w-full border border-border rounded px-2.5 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary/20" />
                  </div>
                  <div>
                    <label class="block text-xs font-medium text-content-secondary mb-1">Start Date</label>
                    <input type="month" [(ngModel)]="edu.startDate" (ngModelChange)="markDirty()"
                      class="w-full border border-border rounded px-2.5 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary/20" />
                  </div>
                  <div>
                    <label class="block text-xs font-medium text-content-secondary mb-1">End Date</label>
                    <input type="month" [(ngModel)]="edu.endDate" (ngModelChange)="markDirty()" [disabled]="edu.current"
                      class="w-full border border-border rounded px-2.5 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary/20 disabled:bg-surface" />
                  </div>
                  <div class="flex items-center gap-2 pt-5">
                    <input type="checkbox" [(ngModel)]="edu.current" (ngModelChange)="markDirty()" [id]="'eduCurrent'+i" class="rounded" />
                    <label [for]="'eduCurrent'+i" class="text-xs text-content-secondary">Currently studying</label>
                  </div>
                </div>
              </div>
            }
          </div>

          <!-- Experience -->
          <div class="bg-white border border-border rounded-xl p-5">
            <div class="flex items-center justify-between mb-4">
              <h2 class="text-sm font-bold uppercase tracking-widest text-content-muted">Experience</h2>
              <button (click)="addExperience()" class="text-xs text-primary border border-primary rounded px-2.5 py-1 hover:bg-primary/5">+ Add</button>
            </div>
            @for (exp of form.experience; track $index; let i = $index) {
              <div class="border border-border rounded-lg p-4 mb-3">
                <div class="flex justify-end mb-2">
                  <button (click)="removeExperience(i)" class="text-xs text-red-500 hover:text-red-700">Remove</button>
                </div>
                <div class="grid grid-cols-2 gap-3">
                  <div>
                    <label class="block text-xs font-medium text-content-secondary mb-1">Company</label>
                    <input type="text" [(ngModel)]="exp.company" (ngModelChange)="markDirty()" class="w-full border border-border rounded px-2.5 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary/20" />
                  </div>
                  <div>
                    <label class="block text-xs font-medium text-content-secondary mb-1">Title</label>
                    <input type="text" [(ngModel)]="exp.title" (ngModelChange)="markDirty()" class="w-full border border-border rounded px-2.5 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary/20" />
                  </div>
                  <div class="col-span-2">
                    <label class="block text-xs font-medium text-content-secondary mb-1">Description</label>
                    <textarea [(ngModel)]="exp.description" (ngModelChange)="markDirty()" rows="2" class="w-full border border-border rounded px-2.5 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary/20 resize-none"></textarea>
                  </div>
                  <div>
                    <label class="block text-xs font-medium text-content-secondary mb-1">Start Date</label>
                    <input type="month" [(ngModel)]="exp.startDate" (ngModelChange)="markDirty()"
                      class="w-full border border-border rounded px-2.5 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary/20" />
                  </div>
                  <div>
                    <label class="block text-xs font-medium text-content-secondary mb-1">End Date</label>
                    <input type="month" [(ngModel)]="exp.endDate" (ngModelChange)="markDirty()" [disabled]="exp.current"
                      class="w-full border border-border rounded px-2.5 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary/20 disabled:bg-surface" />
                  </div>
                  <div class="flex items-center gap-2">
                    <input type="checkbox" [(ngModel)]="exp.current" (ngModelChange)="markDirty()" [id]="'expCurrent'+i" class="rounded" />
                    <label [for]="'expCurrent'+i" class="text-xs text-content-secondary">Currently working</label>
                  </div>
                </div>
              </div>
            }
          </div>

          <!-- Skills -->
          <div class="bg-white border border-border rounded-xl p-5">
            <div class="flex items-center justify-between mb-4">
              <h2 class="text-sm font-bold uppercase tracking-widest text-content-muted">Skills</h2>
              <button (click)="addSkill()" class="text-xs text-primary border border-primary rounded px-2.5 py-1 hover:bg-primary/5">+ Add</button>
            </div>
            <div class="flex flex-wrap gap-2 mb-3">
              @for (skill of form.skills; track $index; let i = $index) {
                <div class="flex items-center gap-1 bg-surface rounded-full px-3 py-1">
                  <span class="text-xs text-content">{{ skill.name }}</span>
                  <span class="text-[10px] text-content-muted">({{ skill.level }})</span>
                  <button (click)="removeSkill(i)" class="text-content-muted hover:text-red-500 ml-1 text-xs">×</button>
                </div>
              }
            </div>
            @if (addingSkill()) {
              <div class="flex gap-2 items-end">
                <div class="flex-1">
                  <input type="text" [(ngModel)]="newSkillName" placeholder="Skill name"
                    class="w-full border border-border rounded px-2.5 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary/20" />
                </div>
                <div>
                  <select [(ngModel)]="newSkillLevel" class="border border-border rounded px-2.5 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary/20 bg-white">
                    <option value="Beginner">Beginner</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Expert">Expert</option>
                  </select>
                </div>
                <button (click)="confirmAddSkill()" class="bg-primary text-white rounded px-3 py-2 text-xs hover:bg-primary-hover">Add</button>
                <button (click)="addingSkill.set(false)" class="border border-border rounded px-3 py-2 text-xs hover:bg-surface">Cancel</button>
              </div>
            }
          </div>

          <!-- Projects -->
          <div class="bg-white border border-border rounded-xl p-5">
            <div class="flex items-center justify-between mb-4">
              <h2 class="text-sm font-bold uppercase tracking-widest text-content-muted">Projects</h2>
              <button (click)="addProject()" class="text-xs text-primary border border-primary rounded px-2.5 py-1 hover:bg-primary/5">+ Add</button>
            </div>
            @for (proj of form.projects; track $index; let i = $index) {
              <div class="border border-border rounded-lg p-4 mb-3">
                <div class="flex justify-end mb-2">
                  <button (click)="removeProject(i)" class="text-xs text-red-500 hover:text-red-700">Remove</button>
                </div>
                <div class="space-y-2">
                  <div>
                    <label class="block text-xs font-medium text-content-secondary mb-1">Project Name</label>
                    <input type="text" [(ngModel)]="proj.name" (ngModelChange)="markDirty()" class="w-full border border-border rounded px-2.5 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary/20" />
                  </div>
                  <div>
                    <label class="block text-xs font-medium text-content-secondary mb-1">Description</label>
                    <textarea [(ngModel)]="proj.description" (ngModelChange)="markDirty()" rows="2" class="w-full border border-border rounded px-2.5 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary/20 resize-none"></textarea>
                  </div>
                  <div>
                    <label class="block text-xs font-medium text-content-secondary mb-1">URL (optional)</label>
                    <input type="url" [(ngModel)]="proj.url" (ngModelChange)="markDirty()" class="w-full border border-border rounded px-2.5 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary/20" />
                  </div>
                </div>
              </div>
            }
          </div>

          <!-- Certifications -->
          <div class="bg-white border border-border rounded-xl p-5">
            <div class="flex items-center justify-between mb-4">
              <h2 class="text-sm font-bold uppercase tracking-widest text-content-muted">Certifications</h2>
              <button (click)="addCertification()" class="text-xs text-primary border border-primary rounded px-2.5 py-1 hover:bg-primary/5">+ Add</button>
            </div>
            @for (cert of form.certifications; track $index; let i = $index) {
              <div class="flex items-center gap-2 mb-2">
                <input type="text" [(ngModel)]="form.certifications[i]" (ngModelChange)="markDirty()" placeholder="e.g. AWS Certified Developer"
                  class="flex-1 border border-border rounded px-2.5 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary/20" />
                <button (click)="removeCertification(i)" class="text-red-500 hover:text-red-700 text-sm">×</button>
              </div>
            }
          </div>
        </div>

        <!-- Right: Preview panel -->
        <div class="lg:sticky lg:top-24 h-fit">
          <div class="bg-white border border-border rounded-xl p-4">
            <div class="flex items-center justify-between mb-3">
              <p class="text-xs font-bold uppercase tracking-widest text-content-muted">Preview</p>
              <span class="text-[10px] text-content-muted bg-surface px-2 py-0.5 rounded">{{ selectedTemplate() }}</span>
            </div>
            <div class="transform scale-[0.62] origin-top-left w-[161%] border border-border rounded bg-white min-h-[500px] overflow-hidden">
              <!-- Classic preview -->
              @if (selectedTemplate() === 'Classic') {
                <div class="p-6">
                  <div class="border-b-2 border-[#3D0C11] pb-3 mb-4">
                    <h1 class="text-xl font-bold text-[#3D0C11]">{{ form.title || 'Your Name / Title' }}</h1>
                    @if (form.summary) { <p class="text-xs text-gray-500 mt-1 italic">{{ form.summary }}</p> }
                  </div>
                  @if (form.experience.length) {
                    <div class="mb-4">
                      <p class="text-[9px] font-bold tracking-widest text-[#3D0C11] border-b border-[#3D0C11] pb-1 mb-2">EXPERIENCE</p>
                      @for (exp of form.experience; track $index) {
                        <div class="mb-2">
                          <p class="text-xs font-semibold">{{ exp.title || exp.jobTitle }} <span class="font-normal text-gray-500">· {{ exp.company }}</span></p>
                          <p class="text-[9px] text-gray-400">{{ formatMonthYear(exp.startDate) }} – {{ exp.current ? 'Present' : formatMonthYear(exp.endDate) }}</p>
                          @if (exp.description) { <p class="text-[9px] text-gray-600 mt-0.5">{{ exp.description }}</p> }
                        </div>
                      }
                    </div>
                  }
                  @if (form.education.length) {
                    <div class="mb-4">
                      <p class="text-[9px] font-bold tracking-widest text-[#3D0C11] border-b border-[#3D0C11] pb-1 mb-2">EDUCATION</p>
                      @for (edu of form.education; track $index) {
                        <div class="mb-2">
                          <p class="text-xs font-semibold">{{ edu.degree }} @if(edu.field || edu.fieldOfStudy) { <span class="font-normal">in {{ edu.field || edu.fieldOfStudy }}</span> }</p>
                          <p class="text-[9px] text-gray-500">{{ edu.institution }}</p>
                          <p class="text-[9px] text-gray-400">{{ formatMonthYear(edu.startDate) }} – {{ edu.current ? 'Present' : formatMonthYear(edu.endDate) }}</p>
                        </div>
                      }
                    </div>
                  }
                  @if (form.skills.length) {
                    <div class="mb-4">
                      <p class="text-[9px] font-bold tracking-widest text-[#3D0C11] border-b border-[#3D0C11] pb-1 mb-2">SKILLS</p>
                      <div class="flex flex-wrap gap-1">
                        @for (skill of form.skills; track $index) {
                          <span class="bg-gray-100 text-[9px] px-2 py-0.5 rounded">{{ skill.name }}@if(skill.level){<span class="text-gray-400"> ({{ skill.level }})</span>}</span>
                        }
                      </div>
                    </div>
                  }
                  @if (form.projects.length) {
                    <div class="mb-4">
                      <p class="text-[9px] font-bold tracking-widest text-[#3D0C11] border-b border-[#3D0C11] pb-1 mb-2">PROJECTS</p>
                      @for (proj of form.projects; track $index) {
                        <div class="mb-2">
                          <p class="text-xs font-semibold">{{ proj.name }}</p>
                          @if (proj.description) { <p class="text-[9px] text-gray-600">{{ proj.description }}</p> }
                        </div>
                      }
                    </div>
                  }
                  @if (form.certifications.length) {
                    <div class="mb-4">
                      <p class="text-[9px] font-bold tracking-widest text-[#3D0C11] border-b border-[#3D0C11] pb-1 mb-2">CERTIFICATIONS</p>
                      @for (cert of form.certifications; track $index) {
                        @if (cert) { <p class="text-[9px] text-gray-600 mb-0.5">• {{ cert }}</p> }
                      }
                    </div>
                  }
                </div>
              }
              <!-- Modern preview -->
              @if (selectedTemplate() === 'Modern') {
                <div class="flex min-h-[500px]">
                  <div class="w-36 bg-[#3D0C11] p-4 flex-shrink-0">
                    <p class="text-xs font-bold text-white mb-1">{{ form.title || 'Your Title' }}</p>
                    @if (form.summary) { <p class="text-[8px] text-red-200 italic mb-3">{{ form.summary }}</p> }
                    @if (form.skills.length) {
                      <p class="text-[8px] font-bold text-red-300 tracking-widest mb-1">SKILLS</p>
                      @for (skill of form.skills; track $index) {
                        <p class="text-[8px] text-white mb-0.5">{{ skill.name }}</p>
                      }
                    }
                    @if (form.certifications.length) {
                      <p class="text-[8px] font-bold text-red-300 tracking-widest mt-2 mb-1">CERTIFICATIONS</p>
                      @for (cert of form.certifications; track $index) {
                        @if (cert) { <p class="text-[8px] text-white mb-0.5">• {{ cert }}</p> }
                      }
                    }
                  </div>
                  <div class="flex-1 p-4">
                    @if (form.experience.length) {
                      <p class="text-[9px] font-bold text-[#3D0C11] tracking-widest mb-2">EXPERIENCE</p>
                      @for (exp of form.experience; track $index) {
                        <div class="mb-2">
                          <div class="flex justify-between">
                            <p class="text-xs font-semibold">{{ exp.title || exp.jobTitle }}</p>
                            <p class="text-[8px] text-gray-400">{{ formatMonthYear(exp.startDate) }} – {{ exp.current ? 'Present' : formatMonthYear(exp.endDate) }}</p>
                          </div>
                          <p class="text-[9px] text-[#3D0C11]">{{ exp.company }}</p>
                        </div>
                      }
                    }
                    @if (form.education.length) {
                      <p class="text-[9px] font-bold text-[#3D0C11] tracking-widest mt-3 mb-2">EDUCATION</p>
                      @for (edu of form.education; track $index) {
                        <div class="mb-2">
                          <p class="text-xs font-semibold">{{ edu.degree }}</p>
                          <p class="text-[9px] text-[#3D0C11]">{{ edu.institution }}</p>
                        </div>
                      }
                    }
                  </div>
                </div>
              }
              <!-- Minimal preview -->
              @if (selectedTemplate() === 'Minimal') {
                <div class="p-6">
                  <h1 class="text-xl font-bold text-gray-800 mb-1">{{ form.title || 'Your Name / Title' }}</h1>
                  @if (form.summary) { <p class="text-xs text-gray-500 mb-3">{{ form.summary }}</p> }
                  <div class="border-t border-gray-200 pt-3">
                    @if (form.experience.length) {
                      <p class="text-xs font-bold mb-2">Experience</p>
                      @for (exp of form.experience; track $index) {
                        <div class="flex gap-3 mb-2">
                          <div class="w-20 flex-shrink-0 text-[9px] text-gray-400">{{ formatMonthYear(exp.startDate) }}</div>
                          <div>
                            <p class="text-xs font-semibold">{{ exp.title || exp.jobTitle }}</p>
                            <p class="text-[9px] text-gray-500">{{ exp.company }}</p>
                          </div>
                        </div>
                      }
                    }
                    @if (form.skills.length) {
                      <p class="text-xs font-bold mt-3 mb-1">Skills</p>
                      <p class="text-[9px] text-gray-600">{{ form.skills.map(s => s.name).join(' · ') }}</p>
                    }
                  </div>
                </div>
              }
              <!-- Creative preview -->
              @if (selectedTemplate() === 'Creative') {
                <div>
                  <div class="bg-[#3D0C11] p-5">
                    <h1 class="text-lg font-bold text-white">{{ form.title || 'Your Name / Title' }}</h1>
                    @if (form.summary) { <p class="text-[9px] text-red-200 mt-1">{{ form.summary }}</p> }
                  </div>
                  <div class="p-4 flex gap-4">
                    <div class="flex-1">
                      @if (form.experience.length) {
                        <p class="text-[9px] font-bold bg-gray-100 px-2 py-1 text-[#3D0C11] tracking-widest mb-2">EXPERIENCE</p>
                        @for (exp of form.experience; track $index) {
                          <div class="flex gap-2 mb-2">
                            <div class="w-1.5 bg-[#3D0C11] rounded flex-shrink-0 mt-1" style="height:8px"></div>
                            <div>
                              <p class="text-xs font-semibold">{{ exp.title || exp.jobTitle }} <span class="text-[#3D0C11]">@ {{ exp.company }}</span></p>
                              <p class="text-[8px] text-gray-400">{{ formatMonthYear(exp.startDate) }} – {{ exp.current ? 'Present' : formatMonthYear(exp.endDate) }}</p>
                            </div>
                          </div>
                        }
                      }
                    </div>
                    <div class="w-28 flex-shrink-0">
                      @if (form.skills.length) {
                        <p class="text-[9px] font-bold bg-gray-100 px-2 py-1 text-[#3D0C11] tracking-widest mb-2">SKILLS</p>
                        @for (skill of form.skills; track $index) {
                          <p class="text-[9px] mb-1">{{ skill.name }}</p>
                        }
                      }
                      @if (form.certifications.length) {
                        <p class="text-[9px] font-bold bg-gray-100 px-2 py-1 text-[#3D0C11] tracking-widest mt-2 mb-2">CERTIFICATIONS</p>
                        @for (cert of form.certifications; track $index) {
                          @if (cert) { <p class="text-[9px] mb-1">• {{ cert }}</p> }
                        }
                      }
                    </div>
                  </div>
                </div>
              }
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Sticky bottom bar -->
    <div class="fixed bottom-0 left-0 right-0 bg-white border-t border-border px-6 py-4 flex items-center justify-between z-40">
      <div class="flex items-center gap-3">
        @if (isDirty()) {
          <span class="text-xs text-amber-600 font-medium">● Unsaved changes</span>
        } @else if (lastSaved()) {
          <span class="text-xs text-green-600">✓ Saved</span>
        }
      </div>
      <button
        (click)="saveResume()"
        [disabled]="saving() || !form.title.trim()"
        class="bg-primary text-white rounded-lg px-6 py-2.5 text-sm font-semibold hover:bg-primary-hover disabled:opacity-50 transition-colors"
      >
        {{ saving() ? 'Saving...' : 'Save Resume' }}
      </button>
    </div>
  `
})
export class ResumeBuilderComponent implements OnInit {
  private http = inject(HttpClient);
  private toastService = inject(ToastService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  isEdit = signal(false);
  resumeId = signal<string | null>(null);
  saving = signal(false);
  isDirty = signal(false);
  lastSaved = signal(false);
  addingSkill = signal(false);

  selectedTemplate = signal<TemplateType>('Classic');
  newSkillName = '';
  newSkillLevel: 'Beginner' | 'Intermediate' | 'Expert' = 'Intermediate';

  form: {
    title: string;
    summary: string;
    education: (EducationEntry & { field?: string })[];
    experience: (ExperienceEntry & { title?: string })[];
    skills: SkillEntry[];
    projects: ProjectEntry[];
    certifications: string[];
  } = {
    title: '',
    summary: '',
    education: [],
    experience: [],
    skills: [],
    projects: [],
    certifications: [],
  };

  templates = [
    { label: 'Classic', value: 'Classic' as TemplateType },
    { label: 'Modern', value: 'Modern' as TemplateType },
    { label: 'Minimal', value: 'Minimal' as TemplateType },
    { label: 'Creative', value: 'Creative' as TemplateType },
  ];

  // CanDeactivate support
  hasUnsavedChanges(): boolean {
    return this.isDirty();
  }

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.isEdit.set(true);
      this.resumeId.set(id);
      this.loadResume(id);
    }
  }

  private loadResume(id: string): void {
    // Load from /resumes/my which now includes sections
    this.http.get<{ data: any[] }>('/gateway/resumes/my').subscribe({
      next: (res) => {
        const list = Array.isArray(res.data) ? res.data : [];
        const r = list.find((resume: any) => resume.id === id);
        if (!r) { this.toastService.show('error', 'Resume not found.'); return; }
        this.form.title = r.title;
        this.form.summary = r.summary ?? '';
        this.form.education = (r.educations ?? []).map((e: any) => ({
          ...e,
          field: e.fieldOfStudy,
          startDate: this.normalizeDate(e.startDate),
          endDate: this.normalizeDate(e.endDate)
        }));
        this.form.experience = (r.experiences ?? []).map((e: any) => ({
          ...e, title: e.jobTitle, current: e.isCurrentRole ?? e.current ?? false,
          startDate: this.normalizeDate(e.startDate),
          endDate: this.normalizeDate(e.endDate)
        }));
        this.form.skills = r.skills ?? [];
        this.form.projects = r.projects ?? [];
        this.form.certifications = Array.isArray(r.certifications) ? r.certifications : [];
        this.selectedTemplate.set(r.templateId ?? 'Classic');
        this.isDirty.set(false);
      },
      error: (_err: unknown) => this.toastService.show('error', 'Failed to load resume.')
    });
  }

  markDirty(): void {
    this.isDirty.set(true);
    this.lastSaved.set(false);
  }

  selectTemplate(tpl: TemplateType): void {
    this.selectedTemplate.set(tpl);
    this.markDirty();
  }

  addEducation(): void {
    this.form.education = [...this.form.education, { institution: '', degree: '', fieldOfStudy: '', field: '', startDate: '', current: false }];
    this.markDirty();
  }

  removeEducation(i: number): void {
    this.form.education = this.form.education.filter((_, idx) => idx !== i);
    this.markDirty();
  }

  addExperience(): void {
    this.form.experience = [...this.form.experience, { company: '', jobTitle: '', title: '', description: '', startDate: '', current: false }];
    this.markDirty();
  }

  removeExperience(i: number): void {
    this.form.experience = this.form.experience.filter((_, idx) => idx !== i);
    this.markDirty();
  }

  addSkill(): void {
    this.newSkillName = '';
    this.newSkillLevel = 'Intermediate';
    this.addingSkill.set(true);
  }

  confirmAddSkill(): void {
    if (!this.newSkillName.trim()) return;
    this.form.skills = [...this.form.skills, { name: this.newSkillName.trim(), level: this.newSkillLevel }];
    this.addingSkill.set(false);
    this.markDirty();
  }

  removeSkill(i: number): void {
    this.form.skills = this.form.skills.filter((_, idx) => idx !== i);
    this.markDirty();
  }

  addProject(): void {
    this.form.projects = [...this.form.projects, { name: '', description: '' }];
    this.markDirty();
  }

  removeProject(i: number): void {
    this.form.projects = this.form.projects.filter((_, idx) => idx !== i);
    this.markDirty();
  }

  addCertification(): void {
    this.form.certifications = [...this.form.certifications, ''];
    this.markDirty();
  }

  removeCertification(i: number): void {
    this.form.certifications = this.form.certifications.filter((_, idx) => idx !== i);
    this.markDirty();
  }

  saveResume(): void {
    if (!this.form.title.trim()) return;
    this.saving.set(true);

    const payload = {
      title: this.form.title,
      templateId: this.selectedTemplate(),
      summary: this.form.summary,
      educations: this.form.education.map(e => ({
        institution: e.institution,
        degree: e.degree,
        fieldOfStudy: e.field ?? e.fieldOfStudy ?? '',
        startDate: e.startDate,
        endDate: e.current ? null : e.endDate,
        current: e.current
      })),
      experiences: this.form.experience.map(e => ({
        company: e.company,
        jobTitle: (e as any).title ?? e.jobTitle,
        description: e.description,
        startDate: e.startDate,
        endDate: e.current ? null : e.endDate,
        isCurrentRole: e.current,
        current: e.current
      })),
      skills: this.form.skills,
      projects: this.form.projects,
      certifications: this.form.certifications.filter(c => c.trim()),
    };

    const req = this.isEdit()
      ? this.http.put(`/gateway/resumes/${this.resumeId()}`, payload)
      : this.http.post('/gateway/resumes', payload);

    req.subscribe({
      next: (res: unknown) => {
        this.saving.set(false);
        this.isDirty.set(false);
        this.lastSaved.set(true);
        const data = (res as { data?: { id?: string } })?.data;
        if (!this.isEdit() && data?.id) {
          this.isEdit.set(true);
          this.resumeId.set(data.id);
          this.router.navigate(['/resumes', data.id, 'edit'], { replaceUrl: true });
        }
        this.toastService.show('success', 'Resume saved successfully!');
      },
      error: (_err: unknown) => {
        this.saving.set(false);
        this.toastService.show('error', 'Failed to save resume.');
      }
    });
  }

  /** Convert "2023-06" → "Jun 2023" for display in preview */
  formatMonthYear(value?: string | null): string {
    if (!value) return '';
    // Already "YYYY-MM" format
    if (/^\d{4}-\d{2}$/.test(value)) {
      const [year, month] = value.split('-');
      const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
      return `${months[parseInt(month, 10) - 1]} ${year}`;
    }
    // Full ISO datetime — extract year and month
    try {
      const d = new Date(value);
      if (!isNaN(d.getTime())) {
        const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
        return `${months[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
      }
    } catch { /* fall through */ }
    return value;
  }

  /** Normalize ISO datetime or "YYYY-MM-DD" to "YYYY-MM" for form inputs */
  private normalizeDate(value?: string | null): string {
    if (!value) return '';
    if (/^\d{4}-\d{2}$/.test(value)) return value;
    try {
      const d = new Date(value);
      if (!isNaN(d.getTime())) {
        const y = d.getUTCFullYear();
        const m = String(d.getUTCMonth() + 1).padStart(2, '0');
        return `${y}-${m}`;
      }
    } catch { /* fall through */ }
    return value;
  }
}
