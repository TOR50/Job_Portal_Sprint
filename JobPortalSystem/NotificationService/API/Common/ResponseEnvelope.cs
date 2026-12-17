namespace NotificationService.API.Common;

public class ResponseEnvelope<T>
{
    public bool Success { get; set; }
    public T? Data { get; set; }
    public object? Meta { get; set; }
    public string? Error { get; set; }
    public string TraceId { get; set; } = string.Empty;

    public static ResponseEnvelope<T> Ok(T data, object? meta = null, string traceId = "") =>
        new() { Success = true, Data = data, Meta = meta, TraceId = traceId };

    public static ResponseEnvelope<T> Fail(string error, string traceId = "") =>
        new() { Success = false, Error = error, TraceId = traceId };
}
