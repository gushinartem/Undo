namespace Undo.Data.Models
{
    public class BoardElement
    {
        public int BoardId { get; set; }
        public string ElementId { get; set; } = "";
        public int Version { get; set; }
        public bool IsDeleted { get; set; }

        public string Data { get; set; } = "";
    }
}
