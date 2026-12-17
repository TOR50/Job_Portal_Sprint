using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ResumeService.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddUnlockResumeTracking : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "ResumeUnlockRequests",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    CorrelationId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    RecruiterId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ResumeId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    Status = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ResumeUnlockRequests", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "UnlockedResumes",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    RecruiterId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ResumeId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    UnlockedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_UnlockedResumes", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_ResumeUnlockRequests_CorrelationId",
                table: "ResumeUnlockRequests",
                column: "CorrelationId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_ResumeUnlockRequests_RecruiterId_ResumeId_Status",
                table: "ResumeUnlockRequests",
                columns: new[] { "RecruiterId", "ResumeId", "Status" });

            migrationBuilder.CreateIndex(
                name: "IX_UnlockedResumes_RecruiterId_ResumeId",
                table: "UnlockedResumes",
                columns: new[] { "RecruiterId", "ResumeId" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "ResumeUnlockRequests");

            migrationBuilder.DropTable(
                name: "UnlockedResumes");
        }
    }
}
