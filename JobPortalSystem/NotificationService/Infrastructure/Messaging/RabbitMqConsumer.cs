using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using NotificationService.Application.DTOs;
using NotificationService.Domain.Entities;
using NotificationService.Hubs;
using NotificationService.Infrastructure.Persistence;
using RabbitMQ.Client;
using RabbitMQ.Client.Events;

namespace NotificationService.Infrastructure.Messaging;

/// <summary>
/// Background service that consumes events from RabbitMQ and creates
/// persisted notifications, then pushes them via SignalR.
/// </summary>
public class RabbitMqConsumer(
    IConfiguration config,
    IServiceScopeFactory scopeFactory,
    IHubContext<NotificationHub> hubContext,
    ILogger<RabbitMqConsumer> logger) : BackgroundService
{
    private IConnection? _connection;
    private IModel? _channel;

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        // Retry connecting to RabbitMQ on startup (it may not be ready yet)
        for (int attempt = 1; attempt <= 10; attempt++)
        {
            try
            {
                Connect();
                break;
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "RabbitMQ connect attempt {Attempt}/10 failed — retrying in 5s", attempt);
                await Task.Delay(5000, stoppingToken);
            }
        }

        if (_channel == null)
        {
            logger.LogError("Could not connect to RabbitMQ after 10 attempts — consumer not started");
            return;
        }

        stoppingToken.Register(() =>
        {
            _channel?.Close();
            _connection?.Close();
        });

        // Block until cancellation requested — keeps handlers alive
        try
        {
            await Task.Delay(Timeout.Infinite, stoppingToken);
        }
        catch (OperationCanceledException)
        {
            logger.LogInformation("RabbitMQ consumer shutting down gracefully");
        }
    }

    private void Connect()
    {
        var factory = new ConnectionFactory
        {
            HostName = config["RabbitMQ:Host"] ?? "localhost",
            UserName = config["RabbitMQ:Username"] ?? "guest",
            Password = config["RabbitMQ:Password"] ?? "guest",
            DispatchConsumersAsync = true
        };

        _connection = factory.CreateConnection();
        _channel = _connection.CreateModel();

        // ── application-events (fanout) ──────────────────────────────────────
        const string appExchange = "application-events";
        _channel.ExchangeDeclare(appExchange, ExchangeType.Fanout, durable: true);
        var appQueue = _channel.QueueDeclare("notification-service.application-events", durable: true, exclusive: false, autoDelete: false);
        _channel.QueueBind(appQueue.QueueName, appExchange, string.Empty);

        var appConsumer = new AsyncEventingBasicConsumer(_channel);
        appConsumer.Received += async (_, ea) =>
        {
            try
            {
                var json = Encoding.UTF8.GetString(ea.Body.ToArray());
                var evt = JsonSerializer.Deserialize<ApplicationStatusChangedEvent>(json,
                    new JsonSerializerOptions { PropertyNameCaseInsensitive = true });
                if (evt != null) await HandleApplicationStatusChangedAsync(evt);
                _channel.BasicAck(ea.DeliveryTag, false);
            }
            catch (JsonException jex)
            {
                logger.LogError(jex, "Failed to deserialize ApplicationStatusChangedEvent message");
                _channel.BasicNack(ea.DeliveryTag, false, requeue: false);
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Unexpected error processing application-events message");
                _channel.BasicNack(ea.DeliveryTag, false, requeue: false);
            }
        };
        _channel.BasicConsume(appQueue.QueueName, autoAck: false, appConsumer);

        // ── admin-events (topic) ─────────────────────────────────────────────
        const string adminExchange = "admin-events";
        _channel.ExchangeDeclare(adminExchange, ExchangeType.Topic, durable: true);

        // Job moderation events
        var jobModerationQueue = _channel.QueueDeclare("notification-service.job-moderation", durable: true, exclusive: false, autoDelete: false);
        _channel.QueueBind(jobModerationQueue.QueueName, adminExchange, "job.moderation.*");

        var jobModerationConsumer = new AsyncEventingBasicConsumer(_channel);
        jobModerationConsumer.Received += async (_, ea) =>
        {
            try
            {
                var json = Encoding.UTF8.GetString(ea.Body.ToArray());
                var evt = JsonSerializer.Deserialize<JobModerationEvent>(json,
                    new JsonSerializerOptions { PropertyNameCaseInsensitive = true });
                if (evt != null) await HandleJobModerationAsync(evt);
                _channel.BasicAck(ea.DeliveryTag, false);
            }
            catch (JsonException jex)
            {
                logger.LogError(jex, "Failed to deserialize JobModerationEvent message");
                _channel.BasicNack(ea.DeliveryTag, false, requeue: false);
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Unexpected error processing job-moderation message");
                _channel.BasicNack(ea.DeliveryTag, false, requeue: false);
            }
        };
        _channel.BasicConsume(jobModerationQueue.QueueName, autoAck: false, jobModerationConsumer);

        // User events (registration, deletion)
        var userEventsQueue = _channel.QueueDeclare("notification-service.user-events", durable: true, exclusive: false, autoDelete: false);
        _channel.QueueBind(userEventsQueue.QueueName, adminExchange, "user.*");

        var userEventsConsumer = new AsyncEventingBasicConsumer(_channel);
        userEventsConsumer.Received += async (_, ea) =>
        {
            try
            {
                var json = Encoding.UTF8.GetString(ea.Body.ToArray());
                var routingKey = ea.RoutingKey;

                if (routingKey == "user.registered")
                {
                    var evt = JsonSerializer.Deserialize<UserRegisteredEvent>(json,
                        new JsonSerializerOptions { PropertyNameCaseInsensitive = true });
                    if (evt != null) await HandleUserRegisteredAsync(evt);
                }
                else if (routingKey == "user.deleted")
                {
                    var evt = JsonSerializer.Deserialize<UserDeletedEvent>(json,
                        new JsonSerializerOptions { PropertyNameCaseInsensitive = true });
                    if (evt != null) await HandleUserDeletedAsync(evt);
                }

                _channel.BasicAck(ea.DeliveryTag, false);
            }
            catch (JsonException jex)
            {
                logger.LogError(jex, "Failed to deserialize user event message");
                _channel.BasicNack(ea.DeliveryTag, false, requeue: false);
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Unexpected error processing user-events message");
                _channel.BasicNack(ea.DeliveryTag, false, requeue: false);
            }
        };
        _channel.BasicConsume(userEventsQueue.QueueName, autoAck: false, userEventsConsumer);

        // Job submitted events (for admin moderation queue alerts)
        var jobSubmittedQueue = _channel.QueueDeclare("notification-service.job-submitted", durable: true, exclusive: false, autoDelete: false);
        _channel.QueueBind(jobSubmittedQueue.QueueName, adminExchange, "job.submitted");

        var jobSubmittedConsumer = new AsyncEventingBasicConsumer(_channel);
        jobSubmittedConsumer.Received += async (_, ea) =>
        {
            try
            {
                var json = Encoding.UTF8.GetString(ea.Body.ToArray());
                var evt = JsonSerializer.Deserialize<JobSubmittedEvent>(json,
                    new JsonSerializerOptions { PropertyNameCaseInsensitive = true });
                if (evt != null) await HandleJobSubmittedAsync(evt);
                _channel.BasicAck(ea.DeliveryTag, false);
            }
            catch (JsonException jex)
            {
                logger.LogError(jex, "Failed to deserialize JobSubmittedEvent message");
                _channel.BasicNack(ea.DeliveryTag, false, requeue: false);
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Unexpected error processing job-submitted message");
                _channel.BasicNack(ea.DeliveryTag, false, requeue: false);
            }
        };
        _channel.BasicConsume(jobSubmittedQueue.QueueName, autoAck: false, jobSubmittedConsumer);

        logger.LogInformation("RabbitMQ consumer connected and listening on all queues");
    }

    // ── Handlers ────────────────────────────────────────────────────────────

    private async Task HandleApplicationStatusChangedAsync(ApplicationStatusChangedEvent evt)
    {
        // Only notify on meaningful status changes (not the initial Submitted→Submitted)
        if (evt.OldStatus == evt.NewStatus) return;

        var (title, message) = evt.NewStatus switch
        {
            "Reviewed"    => ("Application Reviewed", $"Your application{FormatJobTitle(evt.JobTitle)} has been reviewed by the recruiter."),
            "Shortlisted" => ("🎉 You've Been Shortlisted!", $"Congratulations! You've been shortlisted{FormatJobTitle(evt.JobTitle)}."),
            "Rejected"    => ("Application Update", $"Your application{FormatJobTitle(evt.JobTitle)} was not selected to move forward."),
            "Submitted"   => ("Application Submitted", $"Your application{FormatJobTitle(evt.JobTitle)} was successfully submitted."),
            _             => ("Application Update", $"Your application status changed to {evt.NewStatus}.")
        };

        var notification = new Notification
        {
            UserId = evt.JobSeekerId,
            Type = "ApplicationStatusChanged",
            Title = title,
            Message = message,
            Link = $"/applications/{evt.ApplicationId}"
        };

        await PersistAndPushAsync(notification, $"user:{evt.JobSeekerId}");
    }

    private async Task HandleJobModerationAsync(JobModerationEvent evt)
    {
        // Notify the recruiter who posted the job
        var (title, message) = evt.Action switch
        {
            "Approved" => ("Job Listing Approved ✓", $"Your job listing \"{evt.JobTitle}\" has been approved and is now live."),
            "Flagged"  => ("Job Listing Flagged", $"Your job listing \"{evt.JobTitle}\" has been flagged for review{(evt.Reason != null ? $": {evt.Reason}" : ".")}."),
            _          => ("Job Listing Update", $"Your job listing \"{evt.JobTitle}\" status changed to {evt.Action}.")
        };

        var recruiterNotification = new Notification
        {
            UserId = evt.RecruiterId,
            Type = "JobModeration",
            Title = title,
            Message = message,
            Link = $"/jobs/{evt.JobId}"
        };

        await PersistAndPushAsync(recruiterNotification, $"user:{evt.RecruiterId}");
    }

    private async Task HandleUserRegisteredAsync(UserRegisteredEvent evt)
    {
        // Broadcast to all admins
        var notification = new Notification
        {
            TargetRole = "Admin",
            Type = "UserRegistered",
            Title = "New User Registered",
            Message = $"{evt.DisplayName} ({evt.Email}) joined as {evt.Role}.",
            Link = "/users"
        };

        await PersistAndPushAsync(notification, "role:Admin");
    }

    private async Task HandleUserDeletedAsync(UserDeletedEvent evt)
    {
        // Broadcast to all admins
        var notification = new Notification
        {
            TargetRole = "Admin",
            Type = "UserDeleted",
            Title = "User Account Deleted",
            Message = $"User account {evt.Email} was deleted.",
            Link = "/users"
        };

        await PersistAndPushAsync(notification, "role:Admin");
    }

    private async Task HandleJobSubmittedAsync(JobSubmittedEvent evt)
    {
        // Broadcast to all admins — new job needs moderation
        var notification = new Notification
        {
            TargetRole = "Admin",
            Type = "JobSubmitted",
            Title = "New Job Pending Moderation",
            Message = $"\"{evt.JobTitle}\" by {evt.CompanyName} is awaiting review.",
            Link = "/jobs"
        };

        await PersistAndPushAsync(notification, "role:Admin");
    }

    // ── Helpers ─────────────────────────────────────────────────────────────

    private async Task PersistAndPushAsync(Notification notification, string signalRGroup)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<NotificationDbContext>();

        await db.Notifications.AddAsync(notification);
        await db.SaveChangesAsync();

        var payload = new
        {
            id = notification.Id,
            type = notification.Type,
            title = notification.Title,
            message = notification.Message,
            link = notification.Link,
            isRead = notification.IsRead,
            createdAt = notification.CreatedAt
        };

        await hubContext.Clients.Group(signalRGroup).SendAsync("ReceiveNotification", payload);
        logger.LogInformation("Notification pushed to group {Group}: {Title}", signalRGroup, notification.Title);
    }

    private static string FormatJobTitle(string? title) =>
        string.IsNullOrEmpty(title) ? string.Empty : $" for \"{title}\"";

    public override void Dispose()
    {
        _channel?.Dispose();
        _connection?.Dispose();
        base.Dispose();
    }
}
