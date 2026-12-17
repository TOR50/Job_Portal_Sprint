using System.Text;
using System.Text.Json;
using RabbitMQ.Client;

namespace JobCatalogService.Infrastructure.Services;

/// <summary>Publishes domain events to the admin-events topic exchange.</summary>
public class AdminEventPublisher(IConfiguration config, ILogger<AdminEventPublisher> logger) : IDisposable
{
    private IConnection? _connection;
    private IModel? _channel;
    private const string Exchange = "admin-events";

    private void EnsureConnected()
    {
        if (_channel != null && _channel.IsOpen) return;
        var factory = new ConnectionFactory
        {
            HostName = config["RabbitMQ:Host"] ?? "localhost",
            UserName = config["RabbitMQ:Username"] ?? "guest",
            Password = config["RabbitMQ:Password"] ?? "guest"
        };
        _connection = factory.CreateConnection();
        _channel = _connection.CreateModel();
        _channel.ExchangeDeclare(Exchange, ExchangeType.Topic, durable: true);
    }

    public void Publish(string routingKey, object payload)
    {
        try
        {
            EnsureConnected();
            var body = Encoding.UTF8.GetBytes(JsonSerializer.Serialize(payload));
            _channel!.BasicPublish(Exchange, routingKey, body: body);
            logger.LogInformation("Published {RoutingKey} to {Exchange}", routingKey, Exchange);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Failed to publish {RoutingKey} — swallowing", routingKey);
        }
    }

    public void Dispose()
    {
        _channel?.Dispose();
        _connection?.Dispose();
    }
}
