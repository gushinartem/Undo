using System.ComponentModel.DataAnnotations;

namespace Undo.Data.Models
{
    public class Board
    {
        public int Id { get; set; }


        [MaxLength(256)]
        public string Name { get; set; } = "";
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        public List<BoardElement> Elements { get; set; } = new List<BoardElement>();

        public List<HistoryAction> History { get; set; } = new List<HistoryAction>();
    }
}