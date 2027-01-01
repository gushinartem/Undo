using Microsoft.EntityFrameworkCore;
using Undo.Data.Models;


namespace Undo.Data.DbConnection
{
    public class AppDbContext : DbContext
    {
        public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }


        public DbSet<Board> Boards { get; set; }
        public DbSet<BoardElement> BoardElements { get; set; }

        public DbSet<HistoryAction> HistoryActions { get; set; }

        public DbSet<BoardFile> BoardFiles { get; set; }
        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {

            modelBuilder.Entity<BoardElement>()
                .HasKey(be => new { be.BoardId, be.ElementId });

            base.OnModelCreating(modelBuilder);
        }


    }
}
