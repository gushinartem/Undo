using Microsoft.AspNetCore.SignalR;
using System.Text.Json;
using Undo.Services;
using Undo.Data.Models;
using SQLitePCL;

namespace Undo.Hubs
{
    public class DrawHub(BoardService _boardService) : Hub
    {

        public async Task<Board> CreateBoard(string name)
        {
            return await _boardService.CreateBoardAsync(name);
        }
        public async Task<List<Board>> GetBoards()
        {
            var boards = await _boardService.GetBoardsAsync();
            if(boards.Count == 0)
            {
                await _boardService.CreateDefaultBoardAsync();
                boards = await _boardService.GetBoardsAsync();
            }
            return boards;
        }

        public async Task<List<string>> JoinBoard(int boardId, string userName)
        {
            Context.Items["userName"] = userName;
            await Groups.AddToGroupAsync(Context.ConnectionId, $"board{boardId}");
            return await _boardService.GetElementsAsync(boardId);
        }






        public async Task<List<string>> GetElements(int boardId)
        {
            return await _boardService.GetElementsAsync(boardId);
        }

        public async Task Save(int boardId ,string action, JsonElement el)
        {
            await _boardService.SaveElementAsync(boardId , action, el);
        }
        public async Task Draw(int boardId ,object? changes)
        {
            await Clients.OthersInGroup($"board{boardId}").SendAsync("Draw", changes);
        }





        public async Task SaveFile(int boardId, JsonElement file)
        {
            await _boardService.SaveFileAsync(boardId, file);
            await Clients.OthersInGroup($"board{boardId}").SendAsync("File", file);
        }

        public async Task<List<string>> GetFiles(int boardId) => 
            await _boardService.GetFilesAsync(boardId);

    }
}
