namespace GoldenTable.Common.Infrastructure.Outbox;

public sealed class OutboxMessage
{
    public Guid Id { get; set; }
    public string Type { get; set; }
    public string Content { get; set; }
    public DateTime OccurredOnUtc { get; set; }

    /// <summary>Set once every handler consumed the message</summary>
    public DateTime? ProcessedOnUtc { get; set; }

    /// <summary>How many times the job tried to process the message</summary>
    public int Attempts { get; set; }

    /// <summary>Set when the message failed on its last allowed attempt. The job won't pick it up again.</summary>
    public DateTime? FailedOnUtc { get; set; }

    /// <summary>The error of the last failed attempt, cleared once the message is processed</summary>
    public string? Error { get; set; }
}
