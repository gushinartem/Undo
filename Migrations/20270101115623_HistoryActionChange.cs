using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Undo.Migrations
{
    /// <inheritdoc />
    public partial class HistoryActionChange : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "After",
                table: "HistoryActions",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Before",
                table: "HistoryActions",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ElementId",
                table: "HistoryActions",
                type: "TEXT",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "ElementType",
                table: "HistoryActions",
                type: "TEXT",
                nullable: false,
                defaultValue: "");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "After",
                table: "HistoryActions");

            migrationBuilder.DropColumn(
                name: "Before",
                table: "HistoryActions");

            migrationBuilder.DropColumn(
                name: "ElementId",
                table: "HistoryActions");

            migrationBuilder.DropColumn(
                name: "ElementType",
                table: "HistoryActions");
        }
    }
}
