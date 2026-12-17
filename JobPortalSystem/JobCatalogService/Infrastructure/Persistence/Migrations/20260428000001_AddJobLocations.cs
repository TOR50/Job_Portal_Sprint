using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace JobCatalogService.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddJobLocations : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Locations",
                table: "Jobs",
                type: "nvarchar(max)",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Locations",
                table: "Jobs");
        }
    }
}
