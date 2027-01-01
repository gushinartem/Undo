namespace Undo.Data.Models
{
    public class BoardFile
    {
        public int Id { get; set; }
        public int BoardId { get; set; }
        public string FileId { get; set; } = "";
        public string Json { get; set; } = "";
    }
}
