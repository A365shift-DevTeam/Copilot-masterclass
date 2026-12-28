using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class EmailOneTimeCodes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Codes used to come from an authenticator app. Anyone who had that on turns it on again, once an email account is set up.
            migrationBuilder.Sql("UPDATE \"Admins\" SET \"TwoFactorOn\" = FALSE, \"RecoveryCodes\" = NULL;");

            migrationBuilder.DropColumn(
                name: "TotpLastStep",
                table: "Admins");

            migrationBuilder.DropColumn(
                name: "TotpSecret",
                table: "Admins");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<long>(
                name: "TotpLastStep",
                table: "Admins",
                type: "bigint",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "TotpSecret",
                table: "Admins",
                type: "text",
                nullable: true);
        }
    }
}
