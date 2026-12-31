using System.ComponentModel.DataAnnotations;

namespace Undo.Data.Models
{
    public class HistoryAction
    {
        public int Id { get; set; }

        public int BoardId { get; set; }
        public string UserName { get; set; } = "";

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        [MaxLength(256)]
        public string Action { get; set; } = "";
    }
}
