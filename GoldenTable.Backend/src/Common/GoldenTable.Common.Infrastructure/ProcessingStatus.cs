namespace GoldenTable.Common.Infrastructure;

/// <summary>
///     What an inbox or outbox message becomes after one attempt to process it
/// </summary>
public enum ProcessingStatus
{
    /// <summary>Every handler consumed the message</summary>
    Processed,

    /// <summary>A handler failed, the message stays pending for the next run</summary>
    Retry,

    /// <summary>A handler failed on the last allowed attempt, the message is not picked up again</summary>
    Failed
}
