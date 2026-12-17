namespace PaymentService.Domain.Enums;

public enum TransactionType
{
    Credit,
    Debit,
    /// <summary>Legacy value stored in the database. Treat as Debit.</summary>
    Deduction,
    /// <summary>Legacy value stored in the database. Treat as Credit.</summary>
    TopUp
}
