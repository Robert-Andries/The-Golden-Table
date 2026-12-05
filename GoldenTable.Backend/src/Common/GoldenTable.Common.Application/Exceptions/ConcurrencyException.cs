namespace GoldenTable.Common.Application.Exceptions;

/// <summary>
///     Thrown when saving changes made from a stale copy: someone else saved the same entity after it was loaded.
///     Lets the application layer react to a conflict without depending on EF Core.
/// </summary>
public sealed class ConcurrencyException(string message, Exception? innerException = null)
    : Exception(message, innerException);
