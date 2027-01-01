using Microsoft.AspNetCore.SignalR;
using System.Drawing;
using Undo.Hubs;

namespace Undo.Services
{
    public class BoardUsersService(IHubContext<DrawHub> _hub)
    {
        private readonly Dictionary<(string ConnectionId, int BoardId), 
            (string Name, string Color)> _users = new();

        private static readonly string[] _colors =
        [
            "#e03131", "#1971c2", "#2f9e44", "#e8590c", "#9c36b5", "#0c8599",
            "#c2255c", "#5c940d", "#6741d9", "#846358", "#a17c00", "#495057"
        ];

        public Task Add(string connectionId, int boardId, string name)
        {
            lock (_users)
            {
                _users[(connectionId, boardId)] = (name, GetFreeColor(boardId));
                return SendUsers(boardId);
            }
        }

        public Task Remove(string connectionId, int boardId)
        {
            lock (_users)
            {
                if (!_users.Remove((connectionId, boardId))) return Task.CompletedTask;
                return SendUsers(boardId);
            }
        }

        public Task RemoveFromAll(string connectionId)
        {
            lock (_users)
            {
                var boardIds = _users.Keys
                    .Where(k => k.ConnectionId == connectionId)
                    .Select(k => k.BoardId)
                    .ToList();

                return Task.WhenAll(boardIds.Select(id => Remove(connectionId, id)).ToList());
            }
        }

        public int Count(int boardId)
        {
            lock (_users)
            {
                return _users.Keys.Count(k => k.BoardId == boardId);
            }
        }

        private Task SendUsers(int boardId)
        {
            var users = _users
                .Where(u => u.Key.BoardId == boardId)
                .Select(u => new { Id = u.Key.ConnectionId, u.Value.Name, u.Value.Color })
                .OrderBy(u => u.Name)
                .ToList();

            return _hub.Clients.Group($"board{boardId}").SendAsync("Users", boardId, users);
        }

        private string GetFreeColor(int boardId)
        {
            var used = _users.Where(u => u.Key.BoardId == boardId).Select(u => u.Value.Color);
            var free = _colors.Except(used).ToArray();

            if (free.Length > 0) return free[Random.Shared.Next(free.Length)];

            return $"hsl({Random.Shared.Next(360)} {Random.Shared.Next(50, 90)}% {Random.Shared.Next(30, 45)}%)";
        }
    }
}
