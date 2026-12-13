package query

import (
	"context"
	"strings"
	"unicode/utf8"

	"dbclient/backend/internal/domain"
	"dbclient/backend/internal/usecase/connection"
)

type ValidateQueryInput struct {
	Actor        domain.User
	ConnectionID int64
	Statements   []string
}

type ValidateQuery struct {
	resolver *connection.ResolveCredentials
	driver   domain.DatabaseDriver
}

func NewValidateQuery(resolver *connection.ResolveCredentials, driver domain.DatabaseDriver) *ValidateQuery {
	return &ValidateQuery{resolver: resolver, driver: driver}
}

func (uc *ValidateQuery) Execute(ctx context.Context, input ValidateQueryInput) ([]domain.SQLDiagnostic, error) {
	statements := make([]string, 0, len(input.Statements))
	total := 0
	for _, statement := range input.Statements {
		total += utf8.RuneCountInString(statement)
		if strings.TrimSpace(statement) != "" {
			statements = append(statements, statement)
		}
	}
	if len(statements) != len(input.Statements) || len(statements) == 0 {
		return nil, domain.NewValidationError("Informe ao menos um comando SQL, sem comandos vazios")
	}
	if total > MaxSQLLength {
		return nil, domain.NewValidationError("A consulta excede o limite de 5000 caracteres")
	}

	target, err := uc.resolver.Execute(ctx, input.Actor, input.ConnectionID, domain.AccessRead)
	if err != nil {
		return nil, err
	}

	diagnostics, err := uc.driver.ValidateSQL(ctx, target.Credentials, statements)
	if err != nil {
		return nil, domain.NewUnavailableError("Não foi possível validar o SQL: " + err.Error())
	}
	return diagnostics, nil
}
