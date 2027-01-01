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

            await using var transaction = await _context.Database.BeginTransactionAsync();
            if (!await BoardExistsAsync(boardId)) return null;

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
            await transaction.CommitAsync();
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

        public async Task<string?> DeleteBoardAsync(int boardId)
        {
            await using var transaction = await _context.Database.BeginTransactionAsync();
            var board = await _context.Boards.FindAsync(boardId);
            if (board == null) return null;

            await _context.HistoryActions.Where(a => a.BoardId == boardId).ExecuteDeleteAsync();
            await _context.BoardElements.Where(be => be.BoardId == boardId).ExecuteDeleteAsync();
            await _context.BoardFiles.Where(f => f.BoardId == boardId).ExecuteDeleteAsync();
            _context.Boards.Remove(board);
            await _context.SaveChangesAsync();

            if (!await _context.Boards.AnyAsync()) await CreateDefaultBoardAsync();
            await transaction.CommitAsync();
            return board.Name;
        }

        private Task<bool> BoardExistsAsync(int boardId) => _context.Boards.AnyAsync(b => b.Id == boardId);


        public async Task<List<Board>> GetBoardsAsync()
        {
            return await _context.Boards.OrderBy(b => b.CreatedAt).ToListAsync();
        }


        public async Task SaveFileAsync(int boardId, JsonElement file)
        {
            var fileId = file.GetProperty("id").GetString()!;

            await using var transaction = await _context.Database.BeginTransactionAsync();
            if (!await BoardExistsAsync(boardId)) return;
            if (await _context.BoardFiles.AnyAsync(f => f.BoardId == boardId && f.FileId == fileId)) return;

            _context.BoardFiles.Add(new BoardFile { BoardId = boardId, FileId = fileId, Json = file.GetRawText() });
            await _context.SaveChangesAsync();
            await transaction.CommitAsync();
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
