using JobCatalogService.Application.Interfaces;
using JobCatalogService.Domain.Entities;
using JobCatalogService.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace JobCatalogService.Infrastructure.Repositories;

public class CompanyReviewRepository(JobDbContext db) : ICompanyReviewRepository
{
    public Task<List<CompanyReview>> GetByCompanyIdAsync(Guid companyId, bool approvedOnly = true) =>
        db.CompanyReviews
            .Where(r => r.CompanyId == companyId && (!approvedOnly || r.IsApproved))
            .ToListAsync();

    public async Task AddAsync(CompanyReview review) => await db.CompanyReviews.AddAsync(review);

    public Task SaveChangesAsync() => db.SaveChangesAsync();
}
