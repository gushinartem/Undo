using System.ComponentModel.DataAnnotations;

namespace Undo.Data.Models
{
    public class HistoryAction
    {
        public int Id { get; set; }
        public int BoardId { get; set; }
        public string UserName { get; set; } = "";
        public string Action { get; set; } = "";
        public string ElementType { get; set; } = "";
        public string ElementId { get; set; } = "";
        public string? Before { get; set; }
        public string? After { get; set; }
        public DateTime CreatedAt { get; set; }
    }
}

