using JobCatalogService.API.Common;
using JobCatalogService.Application.DTOs;
using JobCatalogService.Application.Interfaces;
using JobCatalogService.Domain.Entities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace JobCatalogService.API.Controllers;

[ApiController]
[Route("companies")]
public class CompaniesController(
    ICompanyRepository companyRepo,
    ICompanyReviewRepository reviewRepo) : ControllerBase
{
    /// <summary>Get company profile.</summary>
    [HttpGet("{companyId:guid}")]
    public async Task<IActionResult> GetCompany(Guid companyId)
    {
        var company = await companyRepo.GetByIdAsync(companyId);
        if (company == null) return NotFound(ResponseEnvelope<object>.Fail("Company not found.", HttpContext.TraceIdentifier));

        var response = new CompanyResponse
        {
            Id = company.Id,
            Name = company.Name,
            Description = company.Description,
            Website = company.Website,
            LogoUrl = company.LogoUrl,
            Industry = company.Industry,
            Location = company.Location,
            CreatedAt = company.CreatedAt
        };

        return Ok(ResponseEnvelope<object>.Ok(response, traceId: HttpContext.TraceIdentifier));
    }

    /// <summary>Get company reviews.</summary>
    [HttpGet("{companyId:guid}/reviews")]
    public async Task<IActionResult> GetReviews(Guid companyId)
    {
        var reviews = await reviewRepo.GetByCompanyIdAsync(companyId, approvedOnly: true);

        var result = reviews.Select(r => new CompanyReviewResponse
        {
            Id = r.Id,
            CompanyId = r.CompanyId,
            ReviewerId = r.ReviewerId,
            Rating = r.Rating,
            Comment = r.Comment,
            IsApproved = r.IsApproved,
            CreatedAt = r.CreatedAt
        }).ToList();

        return Ok(ResponseEnvelope<object>.Ok(result, traceId: HttpContext.TraceIdentifier));
    }

    /// <summary>Submit a company review (JobSeeker only).</summary>
    [HttpPost("{companyId:guid}/reviews")]
    [Authorize(Roles = "JobSeeker")]
    public async Task<IActionResult> AddReview(Guid companyId, [FromBody] CreateReviewRequest req)
    {
        var company = await companyRepo.GetByIdAsync(companyId);
        if (company == null) return NotFound(ResponseEnvelope<object>.Fail("Company not found.", HttpContext.TraceIdentifier));

        var reviewerId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? User.FindFirstValue("sub") ?? Guid.Empty.ToString());

        var review = new CompanyReview
        {
            CompanyId = companyId,
            ReviewerId = reviewerId,
            Rating = req.Rating,
            Comment = req.Comment
        };

        await reviewRepo.AddAsync(review);
        await reviewRepo.SaveChangesAsync();

        return StatusCode(201, ResponseEnvelope<object>.Ok(new { reviewId = review.Id }, traceId: HttpContext.TraceIdentifier));
    }
}
