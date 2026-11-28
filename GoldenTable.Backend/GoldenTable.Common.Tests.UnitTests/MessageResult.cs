using GoldenTable.Common.Infrastructure;

namespace GoldenTable.Common.Tests.UnitTests;

/// <summary>
///     What the test inbox and outbox jobs record about the last attempt to process a message
/// </summary>
public sealed record MessageResult(ProcessingStatus Status, int Attempts, Exception? Exception);
