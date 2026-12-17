using Elastic.Clients.Elasticsearch;
using JobCatalogService.Application.Interfaces;
using JobCatalogService.Domain.Entities;
using System.Text;
using System.Text.Json;

namespace JobCatalogService.Infrastructure.Services;

/// <summary>
/// Elasticsearch service using direct HTTP calls for search (avoids SDK fluent API issues with ES 9.x)
/// and the official SDK for indexing operations.
/// </summary>
public class ElasticsearchService(
    ElasticsearchClient client,
    IConfiguration config,
    IHttpClientFactory httpClientFactory,
    ILogger<ElasticsearchService> logger) : IElasticsearchService
{
    private const string IndexName = "jobs";
    private readonly string _esUri = config["Elasticsearch:Uri"] ?? "http://localhost:9200";

    private object ToDocument(Job job, string companyName) => new
    {
        id = job.Id.ToString(),
        title = job.Title,
        description = job.Description,
        location = job.Location,
        jobType = job.JobType,
        salaryMin = job.SalaryMin,
        salaryMax = job.SalaryMax,
        companyName,
        moderationStatus = job.ModerationStatus,
        createdAt = job.CreatedAt
    };

    public async Task<bool> IsAvailableAsync()
    {
        try
        {
            var http = httpClientFactory.CreateClient("elasticsearch");
            using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(2));
            var resp = await http.GetAsync($"{_esUri}/_cluster/health", cts.Token);
            return resp.IsSuccessStatusCode;
        }
        catch
        {
            return false;
        }
    }

    public async Task IndexJobAsync(Job job, string companyName)
    {
        try
        {
            await client.IndexAsync(ToDocument(job, companyName),
                i => i.Index(IndexName).Id(job.Id.ToString()));
        }
        catch (Exception ex) { logger.LogError(ex, "ES index failed for job {JobId}", job.Id); }
    }

    public async Task UpdateJobAsync(Job job, string companyName)
    {
        try
        {
            await client.IndexAsync(ToDocument(job, companyName),
                i => i.Index(IndexName).Id(job.Id.ToString()));
        }
        catch (Exception ex) { logger.LogError(ex, "ES update failed for job {JobId}", job.Id); }
    }

    public async Task RemoveJobAsync(Guid jobId)
    {
        try
        {
            await client.DeleteAsync(
                new Elastic.Clients.Elasticsearch.DeleteRequest(IndexName, jobId.ToString()));
        }
        catch (Exception ex) { logger.LogError(ex, "ES remove failed for job {JobId}", jobId); }
    }

    public async Task BulkIndexAsync(IEnumerable<(Job job, string companyName)> jobs)
    {
        var jobList = jobs.ToList();
        if (jobList.Count == 0) return;

        try
        {
            // Build NDJSON bulk request body: alternating action + source lines
            var sb = new StringBuilder();
            foreach (var (job, companyName) in jobList)
            {
                var action = JsonSerializer.Serialize(new
                {
                    index = new { _index = IndexName, _id = job.Id.ToString() }
                });
                var doc = JsonSerializer.Serialize(ToDocument(job, companyName));
                sb.AppendLine(action);
                sb.AppendLine(doc);
            }

            var http = httpClientFactory.CreateClient("elasticsearch");
            var content = new StringContent(sb.ToString(), Encoding.UTF8, "application/x-ndjson");
            var response = await http.PostAsync($"{_esUri}/_bulk", content);
            var body = await response.Content.ReadAsStringAsync();

            if (!response.IsSuccessStatusCode)
            {
                logger.LogError("ES bulk index failed {Status}: {Body}", response.StatusCode, body);
                return;
            }

            // Check for per-item errors in the bulk response
            using var doc2 = JsonDocument.Parse(body);
            if (doc2.RootElement.TryGetProperty("errors", out var errorsEl) && errorsEl.GetBoolean())
            {
                logger.LogWarning("ES bulk index completed with some errors. Response: {Body}", body);
            }
            else
            {
                logger.LogInformation("ES bulk indexed {Count} jobs successfully", jobList.Count);
            }
        }
        catch (Exception ex) { logger.LogError(ex, "ES bulk index failed"); }
    }

    public async Task<(IEnumerable<JobSearchResult> Items, long Total)> SearchAsync(
        string? q, string? location, string? jobType,
        decimal? salaryMin, decimal? salaryMax, int page, int limit, string? sort = "newest")
    {
        try
        {
            // Use term (exact/keyword) for moderationStatus — not analyzed text
            var filterClauses = new List<object>
            {
                new { term = new Dictionary<string, object> { ["moderationStatus.keyword"] = "Approved" } }
            };

            if (!string.IsNullOrWhiteSpace(location))
            {
                filterClauses.Add(new
                {
                    @bool = new
                    {
                        should = new object[]
                        {
                            new { match_phrase = new Dictionary<string, object> { ["location"] = location } },
                            new { wildcard = new Dictionary<string, object> { ["location"] = new { value = $"*{location.ToLowerInvariant()}*", case_insensitive = true } } },
                            new { match = new Dictionary<string, object> { ["location"] = new Dictionary<string, object> { ["query"] = location, ["fuzziness"] = "AUTO", ["operator"] = "or" } } }
                        },
                        minimum_should_match = 1
                    }
                });
            }

            // Support multiple job types (OR logic)
            if (!string.IsNullOrWhiteSpace(jobType))
            {
                var types = jobType.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
                if (types.Length == 1)
                {
                    filterClauses.Add(new { term = new Dictionary<string, object> { ["jobType.keyword"] = types[0] } });
                }
                else if (types.Length > 1)
                {
                    filterClauses.Add(new
                    {
                        @bool = new
                        {
                            should = types.Select(t => (object)new { term = new Dictionary<string, object> { ["jobType.keyword"] = t } }).ToArray(),
                            minimum_should_match = 1
                        }
                    });
                }
            }

            // Salary range filter: job overlaps selected range
            if (salaryMin.HasValue)
                filterClauses.Add(new { range = new Dictionary<string, object> { ["salaryMax"] = new { gte = salaryMin.Value } } });
            if (salaryMax.HasValue)
                filterClauses.Add(new { range = new Dictionary<string, object> { ["salaryMin"] = new { lte = salaryMax.Value } } });

            object queryClause;
            if (!string.IsNullOrWhiteSpace(q))
            {
                queryClause = new
                {
                    @bool = new
                    {
                        must = new object[]
                        {
                            new
                            {
                                @bool = new
                                {
                                    should = new object[]
                                    {
                                        new
                                        {
                                            multi_match = new Dictionary<string, object>
                                            {
                                                ["query"] = q,
                                                ["fields"] = new[] { "title^3", "description", "companyName", "location^2" },
                                                ["fuzziness"] = "AUTO",
                                                ["prefix_length"] = 1,
                                                ["operator"] = "or"
                                            }
                                        },
                                        new
                                        {
                                            match_phrase_prefix = new Dictionary<string, object>
                                            {
                                                ["title"] = new { query = q, boost = 5 }
                                            }
                                        },
                                        new
                                        {
                                            match_phrase_prefix = new Dictionary<string, object>
                                            {
                                                ["description"] = new { query = q }
                                            }
                                        }
                                    },
                                    minimum_should_match = 1
                                }
                            }
                        },
                        filter = filterClauses
                    }
                };
            }
            else
            {
                queryClause = new
                {
                    @bool = new
                    {
                        filter = filterClauses
                    }
                };
            }

            var sortOrder = sort == "oldest" ? "asc" : "desc";
            var sortClause = new object[]
            {
                new { createdAt = new { order = sortOrder } }
            };

            var requestBody = new
            {
                from = (page - 1) * limit,
                size = limit,
                query = queryClause,
                sort = sortClause
            };

            var json = JsonSerializer.Serialize(requestBody);
            logger.LogDebug("ES search query: {Query}", json);

            var http = httpClientFactory.CreateClient("elasticsearch");
            var content = new StringContent(json, Encoding.UTF8, "application/json");
            var response = await http.PostAsync($"{_esUri}/{IndexName}/_search", content);
            var body = await response.Content.ReadAsStringAsync();

            logger.LogDebug("ES search response: {Response}", body);

            if (!response.IsSuccessStatusCode)
            {
                logger.LogWarning("ES search {Status}: {Body}", response.StatusCode, body);
                return (Enumerable.Empty<JobSearchResult>(), 0);
            }

            using var doc = JsonDocument.Parse(body);
            var hitsRoot = doc.RootElement.GetProperty("hits");
            var hits = hitsRoot.GetProperty("hits");

            // Extract total count from ES response
            long total = 0;
            if (hitsRoot.TryGetProperty("total", out var totalEl))
            {
                if (totalEl.ValueKind == JsonValueKind.Object && totalEl.TryGetProperty("value", out var valEl))
                    total = valEl.GetInt64();
                else if (totalEl.ValueKind == JsonValueKind.Number)
                    total = totalEl.GetInt64();
            }

            var results = new List<JobSearchResult>();
            foreach (var hit in hits.EnumerateArray())
            {
                var src = hit.GetProperty("_source");
                results.Add(new JobSearchResult
                {
                    Id = Guid.TryParse(GetStr(src, "id"), out var gid) ? gid : Guid.Empty,
                    Title = GetStr(src, "title"),
                    Description = GetStr(src, "description"),
                    Location = GetStr(src, "location"),
                    JobType = GetStr(src, "jobType"),
                    SalaryMin = GetDecimal(src, "salaryMin"),
                    SalaryMax = GetDecimal(src, "salaryMax"),
                    CompanyName = GetStr(src, "companyName"),
                    CreatedAt = src.TryGetProperty("createdAt", out var ca)
                        ? ca.GetDateTime() : DateTime.UtcNow
                });
            }

            logger.LogInformation("ES search returned {Count}/{Total} results for q={Q} location={Location}", results.Count, total, q, location);
            return (results, total);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "ES search failed — returning empty results");
            return (Enumerable.Empty<JobSearchResult>(), 0);
        }
    }

    private static string GetStr(JsonElement el, string key)
        => el.TryGetProperty(key, out var v) ? v.GetString() ?? "" : "";

    private static decimal? GetDecimal(JsonElement el, string key)
        => el.TryGetProperty(key, out var v) && v.ValueKind != JsonValueKind.Null
            ? (decimal?)v.GetDouble() : null;

    /// <summary>
    /// Scrolls through the entire jobs index and returns every document ID.
    /// Uses the scroll API so it works regardless of index size.
    /// </summary>
    public async Task<HashSet<string>> GetAllIndexedIdsAsync()
    {
        var ids = new HashSet<string>();
        try
        {
            var http = httpClientFactory.CreateClient("elasticsearch");

            // Initial scroll request — fetch only _id, no source needed
            var initBody = JsonSerializer.Serialize(new
            {
                size = 1000,
                _source = false,
                query = new { match_all = new { } }
            });

            var initResponse = await http.PostAsync(
                $"{_esUri}/{IndexName}/_search?scroll=1m",
                new StringContent(initBody, Encoding.UTF8, "application/json"));

            var initJson = await initResponse.Content.ReadAsStringAsync();
            if (!initResponse.IsSuccessStatusCode)
            {
                logger.LogWarning("ES GetAllIndexedIds initial request failed {Status}: {Body}", initResponse.StatusCode, initJson);
                return ids;
            }

            using var initDoc = JsonDocument.Parse(initJson);
            var scrollId = initDoc.RootElement.TryGetProperty("_scroll_id", out var sid) ? sid.GetString() : null;
            CollectIds(initDoc.RootElement, ids);

            // Continue scrolling until no more hits
            while (!string.IsNullOrEmpty(scrollId))
            {
                var scrollBody = JsonSerializer.Serialize(new { scroll = "1m", scroll_id = scrollId });
                var scrollResponse = await http.PostAsync(
                    $"{_esUri}/_search/scroll",
                    new StringContent(scrollBody, Encoding.UTF8, "application/json"));

                var scrollJson = await scrollResponse.Content.ReadAsStringAsync();
                if (!scrollResponse.IsSuccessStatusCode) break;

                using var scrollDoc = JsonDocument.Parse(scrollJson);
                scrollId = scrollDoc.RootElement.TryGetProperty("_scroll_id", out var sid2) ? sid2.GetString() : null;

                var hitsBefore = ids.Count;
                CollectIds(scrollDoc.RootElement, ids);
                if (ids.Count == hitsBefore) break; // no new hits — done
            }

            // Clean up the scroll context
            if (!string.IsNullOrEmpty(scrollId))
            {
                var deleteBody = JsonSerializer.Serialize(new { scroll_id = scrollId });
                await http.SendAsync(new HttpRequestMessage(HttpMethod.Delete, $"{_esUri}/_search/scroll")
                {
                    Content = new StringContent(deleteBody, Encoding.UTF8, "application/json")
                });
            }

            logger.LogInformation("ES GetAllIndexedIds found {Count} documents", ids.Count);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "ES GetAllIndexedIds failed");
        }
        return ids;
    }

    private static void CollectIds(JsonElement root, HashSet<string> ids)
    {
        if (!root.TryGetProperty("hits", out var hitsRoot)) return;
        if (!hitsRoot.TryGetProperty("hits", out var hits)) return;
        foreach (var hit in hits.EnumerateArray())
        {
            if (hit.TryGetProperty("_id", out var idEl))
                ids.Add(idEl.GetString() ?? "");
        }
    }

    /// <summary>
    /// Deletes a batch of documents by ID using the bulk API.
    /// </summary>
    public async Task BulkDeleteAsync(IEnumerable<string> ids)
    {
        var idList = ids.Where(id => !string.IsNullOrEmpty(id)).ToList();
        if (idList.Count == 0) return;
        try
        {
            var sb = new StringBuilder();
            foreach (var id in idList)
            {
                var action = JsonSerializer.Serialize(new
                {
                    delete = new { _index = IndexName, _id = id }
                });
                sb.AppendLine(action);
            }

            var http = httpClientFactory.CreateClient("elasticsearch");
            var response = await http.PostAsync(
                $"{_esUri}/_bulk",
                new StringContent(sb.ToString(), Encoding.UTF8, "application/x-ndjson"));

            var body = await response.Content.ReadAsStringAsync();
            if (!response.IsSuccessStatusCode)
            {
                logger.LogError("ES bulk delete failed {Status}: {Body}", response.StatusCode, body);
                return;
            }

            logger.LogInformation("ES bulk deleted {Count} orphaned documents", idList.Count);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "ES BulkDelete failed");
        }
    }
}
