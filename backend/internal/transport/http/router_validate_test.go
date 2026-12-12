package http_test

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"dbclient/backend/internal/domain"
)

func TestValidateQueryRoute(t *testing.T) {
	drv := &fakeDriver{}
	srv := httptest.NewServer(newTestRouter(t, drv))
	defer srv.Close()

	admin := login(t, srv.URL, "admin@dbclient.local", "admin", "newadminpass")
	expectStatus(t, admin.do(http.MethodPost, "/api/environments", map[string]string{"name": "Produção"}), http.StatusCreated, "create env")
	expectStatus(t, admin.do(http.MethodPost, "/api/environments", map[string]string{"name": "Restrito"}), http.StatusCreated, "create env")
	for i, name := range []string{"prod", "restricted"} {
		expectStatus(t, admin.do(http.MethodPost, "/api/connections", map[string]any{
			"environmentId": i + 1, "name": name, "host": "localhost", "port": 5432,
			"database": "app", "username": "owner", "password": "secret", "sslMode": "prefer",
			"readOnlyUsername": "reader", "readOnlyPassword": "readerpass",
		}), http.StatusCreated, "create conn "+name)
	}
	expectStatus(t, admin.do(http.MethodPost, "/api/users", map[string]any{
		"name": "Ana", "email": "ana@dbclient.local", "password": "initialpass", "role": "member",
		"environments": []map[string]any{{"environmentId": 1, "level": "read"}},
	}), http.StatusCreated, "create member")
	member := login(t, srv.URL, "ana@dbclient.local", "initialpass", "anapassword")

	res := member.do(http.MethodPost, "/api/connections/1/query/validate", map[string]any{
		"statements": []string{"SELECT 1", "SELEC 2"},
	})
	expectStatus(t, res, http.StatusOK, "validate")
	var body struct {
		Diagnostics []domain.SQLDiagnostic `json:"diagnostics"`
	}
	if err := json.NewDecoder(res.Body).Decode(&body); err != nil {
		t.Fatal(err)
	}
	if len(body.Diagnostics) != 1 || body.Diagnostics[0].Statement != 1 || body.Diagnostics[0].Severity != domain.SQLDiagnosticError {
		t.Fatalf("unexpected diagnostics: %+v", body.Diagnostics)
	}
	if len(drv.validations) != 1 || drv.validations[0] != "reader" {
		t.Fatalf("read level should validate with the read-only credentials, got %+v", drv.validations)
	}
	if len(drv.queries) != 0 {
		t.Fatalf("validation must not execute, got %+v", drv.queries)
	}

	expectStatus(t, member.do(http.MethodPost, "/api/connections/1/query/validate", map[string]any{
		"statements": []string{"OFFLINE"},
	}), http.StatusServiceUnavailable, "technical failure")
	expectStatus(t, member.do(http.MethodPost, "/api/connections/1/query/validate", map[string]any{
		"statements": []string{"SELECT 1", "  "},
	}), http.StatusBadRequest, "empty statement")
	expectStatus(t, member.do(http.MethodPost, "/api/connections/2/query/validate", map[string]any{
		"statements": []string{"SELECT 1"},
	}), http.StatusForbidden, "no access")
}
