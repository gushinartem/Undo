using System.Text.Encodings.Web;
using System.Text.Json;

namespace Undo.Services
{
    public static class ElementChanges
    {
        private static readonly string[] _mainProperties =
            ["x", "y", "width", "height", "strokeColor", "backgroundColor", "text"];
        private static readonly string[] _ignored =
            ["version", "versionNonce", "updated", "seed", "isDeleted", "originalText", "points", "lastCommittedPoint"];

        private static readonly JsonSerializerOptions _options =
            new() { Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping };

        public static (string? Before, string? After) Get(JsonElement? before, JsonElement after)
        {
            var existed = before != null && !IsDeleted(before.Value);
            var exists = !IsDeleted(after);

            if (!existed || !exists)
            {
                return (existed ? ToJson(before!.Value, _mainProperties) : null,
                        exists ? ToJson(after, _mainProperties) : null);
            }

            var changed = after.EnumerateObject()
                .Select(p => p.Name)
                .Where(name => !_ignored.Contains(name))
                .Where(name => IsChanged(name) || IsChanged(GetPair(name)))
                .ToArray();

            return (ToJson(before!.Value, changed), ToJson(after, changed));

            bool IsChanged(string name) => GetText(before!.Value, name) != GetText(after, name);
        }

        private static string GetPair(string name) => name switch
        {
            "x" => "y",
            "y" => "x",
            "width" => "height",
            "height" => "width",
            _ => name
        };

        private static bool IsDeleted(JsonElement el) => el.GetProperty("isDeleted").GetBoolean();

        private static string? GetText(JsonElement el, string name) =>
            el.TryGetProperty(name, out var value) ? value.GetRawText() : null;

        private static string ToJson(JsonElement el, string[] names)
        {
            var values = new Dictionary<string, object>();
            foreach (var name in names)
            {
                if (!el.TryGetProperty(name, out var value)) continue;
                values[name] = value.ValueKind == JsonValueKind.Number ? Math.Round(value.GetDouble(), 2) : value;
            }
            return JsonSerializer.Serialize(values, _options);
        }
    }
}
