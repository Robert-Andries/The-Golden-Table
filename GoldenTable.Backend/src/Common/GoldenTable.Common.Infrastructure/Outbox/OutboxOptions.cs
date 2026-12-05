namespace GoldenTable.Common.Infrastructure.Outbox;

public sealed class OutboxOptions
{
    public int IntervalInSeconds { get; set; }
    public int BatchSize { get; set; }

    /// <summary>
    ///     How many times a failing message is tried before it is marked as failed for good.
    ///     Each run of the job is one attempt, so the retries are spaced by <see cref="IntervalInSeconds" />.
    /// </summary>
    public int MaxAttempts { get; set; } = 5;
}
