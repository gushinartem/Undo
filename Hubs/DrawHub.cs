using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using System.Text.Json;
using Undo.Data.Models;
using Undo.Services;
using System.Text;

namespace Undo.Hubs
{
    public class DrawHub(BoardService _boardService ,BoardUsersService _boardUsersService) : Hub
    {
        public async Task<Board> CreateBoard(string? name)
        {
            name = (name ?? "").Trim();
            var nameError = GetNameError(name, 50, "Enter a board name");
            if (nameError != null) throw new HubException(nameError);

            return await _boardService.CreateBoardAsync(name);
        }

        public int GetUsersCount(int boardId) => _boardUsersService.Count(boardId);

        public async Task DeleteBoard(int boardId)
        {
            var boardName = await _boardService.DeleteBoardAsync(boardId);
            if (boardName == null) return;

            var userName = Context.Items["userName"] as string ?? "Someone";
            await Clients.All.SendAsync("BoardDeleted", boardId, boardName, Context.ConnectionId, userName);
        }

        public async Task<List<Board>> GetBoards()
        {
            var boards = await _boardService.GetBoardsAsync();
            if (boards.Count == 0)
            {
                await _boardService.CreateDefaultBoardAsync();
                boards = await _boardService.GetBoardsAsync();
            }
            return boards;
        }

        public async Task<List<string>> JoinBoard(int boardId, string? userName)
        {
            userName = (userName ?? "").Trim();
            var nameError = GetNameError(userName, 30, "Enter your name");
            if (nameError != null) throw new HubException(nameError);

            var boards = await _boardService.GetBoardsAsync();
            if (!boards.Any(b => b.Id == boardId)) throw new HubException("This board doesn't exist");

            Context.Items["userName"] = userName;
            await Groups.AddToGroupAsync(Context.ConnectionId, $"board{boardId}");
            var elements = await _boardService.GetElementsAsync(boardId);

            await _boardUsersService.Add(Context.ConnectionId, boardId, userName);
            return elements;
        }


        public async Task LeaveBoard(int boardId)
        {
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, $"board{boardId}");
            await _boardUsersService.Remove(Context.ConnectionId, boardId);
        }

        public async Task<List<string>> GetElements(int boardId)
        {
            return await _boardService.GetElementsAsync(boardId);
        }

        public async Task Save(int boardId, string action, JsonElement el)
        {
            var userName = Context.Items["userName"] as string ?? "Unknown";
            var historyAction = await _boardService.SaveElementAsync(boardId, userName, action, el);
            if (historyAction != null)
            {
                await Clients.Group($"board{boardId}").SendAsync("History", boardId, historyAction);
            }
        }

        public Task<List<HistoryAction>> GetHistory(int boardId, int? beforeId) =>
            _boardService.GetHistoryAsync(boardId, beforeId);

        public async Task Draw(int boardId, object? changes)
        {
            await Clients.OthersInGroup($"board{boardId}").SendAsync("Draw", boardId, changes);
        }

        public async Task SaveFile(int boardId, JsonElement file)
        {
            await _boardService.SaveFileAsync(boardId, file);
            await Clients.OthersInGroup($"board{boardId}").SendAsync("File", boardId, file);
        }

        public Task<List<string>> GetFiles(int boardId) => _boardService.GetFilesAsync(boardId);

        public async Task Cursor(int boardId, double? x, double? y)
        {
            await Clients.OthersInGroup($"board{boardId}").SendAsync("Cursor", boardId, Context.ConnectionId, x, y);
        }

        public override async Task OnDisconnectedAsync(Exception? exception)
        {
            await _boardUsersService.RemoveFromAll(Context.ConnectionId);
            await base.OnDisconnectedAsync(exception);
        }


        private static string? GetNameError(string name, int maxLength, string emptyText)
        {
            if (name.Length == 0) return emptyText;
            if (name.Length > maxLength) return $"Use {maxLength} characters or less";

            var hasLetter = name.EnumerateRunes().Any(r => Rune.IsLetter(r) || Rune.IsNumber(r));
            if (!hasLetter) return "Use at least one letter or number";

            return null;
        }
    }
}
