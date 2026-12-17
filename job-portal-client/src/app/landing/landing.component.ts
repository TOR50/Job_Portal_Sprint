import { Component, signal, AfterViewInit } from '@angular/core';
import { CommonModule } from '@angular/common';

interface PathwayCard {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  image: string;
  primaryUrl: string;
  secondaryUrl: string;
  primaryText: string;
  secondaryText: string;
}

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [CommonModule],
  styleUrls: ['./landing.component.css'],
  templateUrl: './landing.component.html',
})
export class LandingComponent implements AfterViewInit {

  pathways = signal<PathwayCard[]>([
    {
      id: 'jobseeker',
      title: 'Job Seekers',
      subtitle: 'For Engineers & Builders',
      description: 'Access curated editorial roles at top-tier agencies and startups globally.',
      image: 'https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=800&h=500&fit=crop',
      primaryUrl: 'http://localhost:4201/register',
      secondaryUrl: 'http://localhost:4201/login',
      primaryText: 'Sign Up as Job Seeker',
      secondaryText: 'Log In',
    },
    {
      id: 'recruiter',
      title: 'Recruiters',
      subtitle: 'For Founders & Hiring Managers',
      description: 'Source the top 1% of creative and editorial talent for your next project.',
      image: 'https://images.unsplash.com/photo-1542744173-8e7e53415bb0?w=800&h=500&fit=crop',
      primaryUrl: 'http://localhost:4202/register',
      secondaryUrl: 'http://localhost:4202/login',
      primaryText: 'Sign Up as Recruiter',
      secondaryText: 'Log In',
    },
    {
      id: 'admin',
      title: 'Administrators',
      subtitle: 'For Platform Oversight',
      description: 'Manage the ecosystem, curate listings, and maintain the editorial standard.',
      image: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=800&h=500&fit=crop',
      primaryUrl: 'http://localhost:4200/login',
      secondaryUrl: 'http://localhost:4200/login',
      primaryText: 'Admin Log In',
      secondaryText: 'Log In',
    },
  ]);

  ngAfterViewInit(): void {
    const observer = new IntersectionObserver(
      (entries) => entries.forEach(e => {
        if (e.isIntersecting) { e.target.classList.add('visible'); }
      }),
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );
    document.querySelectorAll('.reveal').forEach(el => observer.observe(el));
  }
}
