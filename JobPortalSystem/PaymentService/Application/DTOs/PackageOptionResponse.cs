namespace PaymentService.Application.DTOs;

public class PackageOptionResponse
{
    public int Points { get; set; }
    public int PriceInRupees { get; set; }
    public int AmountInPaise { get; set; }
    public string Label { get; set; } = string.Empty;
    public bool Popular { get; set; }
}
