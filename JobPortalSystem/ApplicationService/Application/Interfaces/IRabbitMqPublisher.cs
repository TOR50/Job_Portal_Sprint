using ApplicationService.Application.DTOs;

namespace ApplicationService.Application.Interfaces;

public interface IRabbitMqPublisher
{
    Task PublishStatusChangedAsync(ApplicationStatusChangedEvent evt);
}
