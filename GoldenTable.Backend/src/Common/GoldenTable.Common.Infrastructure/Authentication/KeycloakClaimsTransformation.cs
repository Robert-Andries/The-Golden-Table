using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Authentication;
using Microsoft.Extensions.Configuration;

namespace GoldenTable.Common.Infrastructure.Authentication;

internal sealed class KeycloakClaimsTransformation(IConfiguration configuration) : IClaimsTransformation
{
    private const string TransformedClaimType = "urn:goldentable:transformed";
    private const string RolesClaimType = "roles";

    public Task<ClaimsPrincipal> TransformAsync(ClaimsPrincipal principal)
    {
        if (principal.Identity is not ClaimsIdentity identity || !identity.IsAuthenticated)
        {
            return Task.FromResult(principal);
        }

        if (identity.HasClaim(c => c.Type == TransformedClaimType))
        {
            return Task.FromResult(principal);
        }

        identity.AddClaim(new Claim(TransformedClaimType, "true"));

        // Only the roles of the configured API client become role claims. Realm roles and
        // other clients' roles are ignored, so a role named like a permission elsewhere
        // (e.g. a realm role "admin" or "dishes:create") grants nothing here.
        string? clientId = configuration["Keycloak:ClientId"];

        string? resourceAccessJson = principal.FindFirst("resource_access")?.Value;
        foreach (string role in GetClientRoles(resourceAccessJson, clientId))
        {
            AddRoleClaim(identity, role);
        }

        return Task.FromResult(principal);
    }

    /// <summary>
    ///     Reads the roles granted to <paramref name="clientId" /> (or to every client when it is null) from the
    ///     Keycloak <c>resource_access</c> claim. A missing or malformed claim grants no roles.
    /// </summary>
    private static List<string> GetClientRoles(string? resourceAccessJson, string? clientId)
    {
        List<string> result = [];
        if (string.IsNullOrWhiteSpace(resourceAccessJson))
        {
            return result;
        }

        try
        {
            using var doc = JsonDocument.Parse(resourceAccessJson);
            IEnumerable<JsonProperty> clients = doc.RootElement.EnumerateObject()
                .Where(client => clientId is null ||
                                 string.Equals(client.Name, clientId, StringComparison.OrdinalIgnoreCase));
            foreach (JsonProperty client in clients)
            {
                result.AddRange(GetRoles(client.Value));
            }
        }
        catch (JsonException)
        {
            // Ignore tokens with invalid JSON in claims
        }

        return result;
    }

    private static List<string> GetRoles(JsonElement client)
    {
        if (!client.TryGetProperty(RolesClaimType, out JsonElement roles) || roles.ValueKind != JsonValueKind.Array)
        {
            return [];
        }

        return roles.EnumerateArray()
            .Select(role => role.GetString())
            .OfType<string>()
            .ToList();
    }

    private static void AddRoleClaim(ClaimsIdentity identity, string role)
    {
        if (!identity.HasClaim(identity.RoleClaimType, role))
        {
            identity.AddClaim(new Claim(identity.RoleClaimType, role));
        }

        if (identity.RoleClaimType != RolesClaimType && !identity.HasClaim(RolesClaimType, role))
        {
            identity.AddClaim(new Claim(RolesClaimType, role));
        }
    }
}
