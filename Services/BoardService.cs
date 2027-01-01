using Microsoft.EntityFrameworkCore;
using System.Text.Json;
using Undo.Data.DbConnection;
using Undo.Data.Models;



namespace Undo.Services
{
    public class BoardService(AppDbContext _context)
    {



        public async Task<List<string>> GetElementsAsync(int boardId)
        {
            return await _context.BoardElements.Where(be => be.BoardId == boardId && !be.IsDeleted)
                .Select(be => be.Data).ToListAsync();
        }
        public async Task<HistoryAction?> SaveElementAsync(int boardId, string userName, string action, JsonElement el)
        {
            var id = el.GetProperty("id").GetString();
            var version = el.GetProperty("version").GetInt32();
            var elDb = await _context.BoardElements.FindAsync(boardId, id);
            var before = elDb == null ? (JsonElement?)null : JsonSerializer.Deserialize<JsonElement>(elDb.Data);
            if (elDb == null)
            {
                elDb = new BoardElement
                {
                    BoardId = boardId,
                    ElementId = id!,
                    Data = el.GetRawText()
                };
                await _context.BoardElements.AddAsync(elDb);
            }
            else if (version <= elDb.Version)
            {
                return null;
            }
            elDb.Version = version;
            elDb.IsDeleted = el.GetProperty("isDeleted").GetBoolean();
            elDb.Data = el.GetRawText();

            var changes = ElementChanges.Get(before, el);
            var historyAction = new HistoryAction
            {
                BoardId = boardId,
                UserName = userName,
                Action = action,
                ElementType = el.GetProperty("type").GetString()!,
                ElementId = id!,
                Before = changes.Before,
                After = changes.After,
                CreatedAt = DateTime.UtcNow
            };
            _context.HistoryActions.Add(historyAction);
            await _context.SaveChangesAsync();
            return historyAction;
        }




        public async Task<Board> CreateBoardAsync(string boardName)
        {
            var board = new Board { Name = boardName };
            await _context.Boards.AddAsync(board);
            await _context.SaveChangesAsync();
            return board;
        }
        public async Task CreateDefaultBoardAsync() => await CreateBoardAsync("Default");


        public async Task<List<Board>> GetBoardsAsync()
        {
            return await _context.Boards.OrderBy(b => b.CreatedAt).ToListAsync();
        }


        public async Task SaveFileAsync(int boardId, JsonElement file)
        {
            var fileId = file.GetProperty("id").GetString()!;
            if (await _context.BoardFiles.AnyAsync(f => f.BoardId == boardId && f.FileId == fileId)) return;

            _context.BoardFiles.Add(new BoardFile { BoardId = boardId, FileId = fileId, Json = file.GetRawText() });
            await _context.SaveChangesAsync();
        }

        public async Task<List<string>> GetFilesAsync(int boardId) =>
            await _context.BoardFiles.Where(f => f.BoardId == boardId).Select(f => f.Json).ToListAsync();



        public async Task<List<HistoryAction>> GetHistoryAsync(int boardId, int? beforeId)
        {
            var actions = await _context.HistoryActions.AsNoTracking()
                .Where(a => a.BoardId == boardId && (beforeId == null || a.Id < beforeId))
                .OrderByDescending(a => a.Id)
                .Take(50)
                .ToListAsync();

            actions.ForEach(a => a.CreatedAt = DateTime.SpecifyKind(a.CreatedAt, DateTimeKind.Utc));
            return actions;
        }
    }
}
