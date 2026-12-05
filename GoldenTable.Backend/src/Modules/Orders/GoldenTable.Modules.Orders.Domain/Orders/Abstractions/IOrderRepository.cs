namespace GoldenTable.Modules.Orders.Domain.Orders.Abstractions;

/// <summary>
///     Repository for orders
/// </summary>
/// <remarks>No changes will be persisted on the repository until saving is called</remarks>
public interface IOrderRepository
{
    /// <summary>
    ///     Adds an order to the repository
    /// </summary>
    /// <param name="order">Order to add</param>
    Task AddAsync(Order order, CancellationToken cancellationToken = default);

    /// <summary>
    ///     Gets the order with the specified id from the repository
    /// </summary>
    /// <param name="orderId">The id to search for</param>
    /// <returns>Order object if found, null otherwise</returns>
    /// <remarks>
    ///     The order is tracked: changes made to it are persisted when saving, without any update call
    /// </remarks>
    Task<Order?> GetAsync(Guid orderId, CancellationToken cancellationToken = default);

    /// <summary>
    ///     Gets the order a customer placed with the given idempotency key
    /// </summary>
    /// <param name="customerId">The customer who placed the order</param>
    /// <param name="idempotencyKey">The key the client sent with the request that placed it</param>
    /// <returns>Order object if found, null otherwise</returns>
    /// <remarks>The order is not tracked</remarks>
    Task<Order?> GetByIdempotencyKeyAsync(
        Guid customerId,
        Guid idempotencyKey,
        CancellationToken cancellationToken = default);

    /// <summary>
    ///     Gets all the orders
    /// </summary>
    Task<List<Order>> GetAllAsync(CancellationToken cancellationToken = default);

    /// <summary>
    ///     Gets the orders placed by a customer
    /// </summary>
    /// <param name="customerId">The customer who placed the orders</param>
    Task<List<Order>> GetByCustomerAsync(Guid customerId, CancellationToken cancellationToken = default);

    /// <summary>
    ///     Removes the order from the repository
    /// </summary>
    /// <param name="order">The order to remove</param>
    void Remove(Order order);
}
