using JobCatalogService.Application.Interfaces;
using JobCatalogService.Domain.Entities;
using JobCatalogService.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace JobCatalogService.Infrastructure.Repositories;

public class CompanyRepository(JobDbContext db) : ICompanyRepository
{
    public Task<Company?> GetByIdAsync(Guid id) =>
        db.Companies.FindAsync(id).AsTask();

    public Task<Company?> GetByNameAsync(string name) =>
        db.Companies.FirstOrDefaultAsync(c => c.Name == name);

    public async Task AddAsync(Company company) => await db.Companies.AddAsync(company);

    public Task SaveChangesAsync() => db.SaveChangesAsync();
}
