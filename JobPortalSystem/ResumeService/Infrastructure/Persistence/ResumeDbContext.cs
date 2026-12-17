using Microsoft.EntityFrameworkCore;
using ResumeService.Domain.Entities;

namespace ResumeService.Infrastructure.Persistence;

public class ResumeDbContext(DbContextOptions<ResumeDbContext> options) : DbContext(options)
{
    public DbSet<Resume> Resumes => Set<Resume>();
    public DbSet<ResumeEducation> Educations => Set<ResumeEducation>();
    public DbSet<ResumeExperience> Experiences => Set<ResumeExperience>();
    public DbSet<ResumeSkill> Skills => Set<ResumeSkill>();
    public DbSet<ResumeProject> Projects => Set<ResumeProject>();
    public DbSet<UnlockedResume> UnlockedResumes => Set<UnlockedResume>();
    public DbSet<ResumeUnlockRequest> ResumeUnlockRequests => Set<ResumeUnlockRequest>();

    protected override void OnModelCreating(ModelBuilder m)
    {
        m.Entity<Resume>(e =>
        {
            e.HasKey(r => r.Id);
            e.HasIndex(r => r.OwnerId);
            e.Property(r => r.Title).HasMaxLength(300).IsRequired();
            e.Property(r => r.TemplateId).HasMaxLength(50);
        });
        m.Entity<ResumeEducation>(e =>
        {
            e.HasKey(r => r.Id);
            e.HasOne(r => r.Resume).WithMany(r => r.Educations).HasForeignKey(r => r.ResumeId);
        });
        m.Entity<ResumeExperience>(e =>
        {
            e.HasKey(r => r.Id);
            e.HasOne(r => r.Resume).WithMany(r => r.Experiences).HasForeignKey(r => r.ResumeId);
        });
        m.Entity<ResumeSkill>(e =>
        {
            e.HasKey(r => r.Id);
            e.HasOne(r => r.Resume).WithMany(r => r.Skills).HasForeignKey(r => r.ResumeId);
        });
        m.Entity<ResumeProject>(e =>
        {
            e.HasKey(r => r.Id);
            e.HasOne(r => r.Resume).WithMany(r => r.Projects).HasForeignKey(r => r.ResumeId);
        });
        m.Entity<UnlockedResume>(e =>
        {
            e.HasKey(u => u.Id);
            e.HasIndex(u => new { u.RecruiterId, u.ResumeId }).IsUnique();
        });
        m.Entity<ResumeUnlockRequest>(e =>
        {
            e.HasKey(r => r.Id);
            e.HasIndex(r => r.CorrelationId).IsUnique();
            e.HasIndex(r => new { r.RecruiterId, r.ResumeId, r.Status });
            e.Property(r => r.Status).HasMaxLength(20).IsRequired();
        });
    }
}
