using JobCatalogService.Domain.Entities;

namespace JobCatalogService.Application.Interfaces;

public interface ICompanyRepository
{
    Task<Company?> GetByIdAsync(Guid id);
    Task<Company?> GetByNameAsync(string name);
    Task AddAsync(Company company);
    Task SaveChangesAsync();
}
