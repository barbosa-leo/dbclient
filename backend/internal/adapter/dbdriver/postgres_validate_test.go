package dbdriver

import (
	"context"
	"testing"

	"dbclient/backend/internal/domain"
)

func TestValidateSQLClassifiesWithoutExecuting(t *testing.T) {
	creds := integrationCredentials(t)
	ctx := context.Background()
	d := NewPostgresDriver()

	diagnostics, err := d.ValidateSQL(ctx, creds, []string{
		"SELECT 1",
		"CREATE TABLE validate_guard (id int)",
		"SELEC 1",
		"SELECT * FROM validate_missing_table",
		"UPDATE pg_class SET relname = 'x' WHERE",
	})
	if err != nil {
		t.Fatal(err)
	}

	want := []struct {
		statement int
		code      string
		severity  domain.SQLDiagnosticSeverity
		position  int
	}{
		{2, "42601", domain.SQLDiagnosticError, 1},
		{3, "42P01", domain.SQLDiagnosticWarning, 15},
		{4, "42601", domain.SQLDiagnosticError, 40},
	}
	if len(diagnostics) != len(want) {
		t.Fatalf("unexpected diagnostics: %+v", diagnostics)
	}
	for i, w := range want {
		got := diagnostics[i]
		if got.Statement != w.statement || got.Code != w.code || got.Severity != w.severity || got.Position != w.position {
			t.Fatalf("diagnostic %d: got %+v, want %+v", i, got, w)
		}
	}

	res, err := d.ExecuteQuery(ctx, creds, "SELECT to_regclass('validate_guard') IS NULL", 10, true)
	if err != nil {
		t.Fatal(err)
	}
	if res.Rows[0][0] != true {
		t.Fatal("ValidateSQL must not run the statements")
	}
}

func TestValidateSQLReportsAnUnreachableDatabase(t *testing.T) {
	creds := integrationCredentials(t)
	creds.Port = 1

	if _, err := NewPostgresDriver().ValidateSQL(context.Background(), creds, []string{"SELECT 1"}); err == nil {
		t.Fatal("expected a connection error")
	}
}
