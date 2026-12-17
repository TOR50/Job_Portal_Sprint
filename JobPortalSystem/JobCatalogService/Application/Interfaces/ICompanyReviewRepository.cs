using JobCatalogService.Domain.Entities;

namespace JobCatalogService.Application.Interfaces;

public interface ICompanyReviewRepository
{
    Task<List<CompanyReview>> GetByCompanyIdAsync(Guid companyId, bool approvedOnly = true);
    Task AddAsync(CompanyReview review);
    Task SaveChangesAsync();
}
