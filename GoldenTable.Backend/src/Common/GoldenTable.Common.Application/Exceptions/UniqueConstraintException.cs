namespace GoldenTable.Common.Application.Exceptions;

/// <summary>
///     Thrown when a save would store a value that a unique index already holds, for example a row inserted by a
///     request that ran at the same time. Lets the application layer react without depending on EF Core.
/// </summary>
/// <param name="constraintName">The violated index or constraint, when the database reports it</param>
public sealed class UniqueConstraintException(string? constraintName, string message, Exception? innerException = null)
    : Exception(message, innerException)
{
    public string? ConstraintName { get; } = constraintName;
}
