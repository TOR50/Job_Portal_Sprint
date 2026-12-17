using PaymentService.Application.DTOs;

namespace PaymentService.Domain;

/// <summary>
/// Single source of truth for point package definitions.
/// Both the /packages endpoint and payment verification use this.
/// To change pricing, update only this file.
/// </summary>
public static class PackageCatalog
{
    public static readonly IReadOnlyList<PackageOptionResponse> Packages =
    [
        new() { Points = 100,  PriceInRupees = 99,  AmountInPaise = 9900,  Label = "Starter" },
        new() { Points = 500,  PriceInRupees = 449, AmountInPaise = 44900, Label = "Growth",  Popular = true },
        new() { Points = 1000, PriceInRupees = 799, AmountInPaise = 79900, Label = "Pro" },
    ];

    /// <summary>Lookup amountInPaise → points for payment verification.</summary>
    public static readonly IReadOnlyDictionary<int, int> PointsMap =
        Packages.ToDictionary(p => p.AmountInPaise, p => p.Points);
}
