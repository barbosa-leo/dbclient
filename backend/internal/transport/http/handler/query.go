package handler

import (
	"net/http"

	"dbclient/backend/internal/transport/http/middleware"
	"dbclient/backend/internal/usecase/query"
)

type QueryHandler struct {
	executeQuery  *query.ExecuteQuery
	validateQuery *query.ValidateQuery
}

func NewQueryHandler(executeQuery *query.ExecuteQuery, validateQuery *query.ValidateQuery) *QueryHandler {
	return &QueryHandler{executeQuery: executeQuery, validateQuery: validateQuery}
}

func (h *QueryHandler) Execute(w http.ResponseWriter, r *http.Request) {
	user, _ := middleware.UserFromContext(r.Context())
	connID, err := parsePathInt64(r, "id")
	if err != nil {
		writeDomainError(w, err)
		return
	}

	var body struct {
		SQL         string `json:"sql"`
		Limit       int    `json:"limit"`
		SaveHistory bool   `json:"saveHistory"`
	}
	if err := decodeJSON(r, &body); err != nil {
		writeError(w, http.StatusBadRequest, "Payload inválido")
		return
	}

	res, err := h.executeQuery.Execute(r.Context(), query.ExecuteQueryInput{
		Actor:         user,
		ActorUsername: user.Email,
		ConnectionID:  connID,
		SQL:           body.SQL,
		Limit:         body.Limit,
		SaveHistory:   body.SaveHistory,
	})
	if err != nil {
		writeDomainError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, res)
}

func (h *QueryHandler) Validate(w http.ResponseWriter, r *http.Request) {
	user, _ := middleware.UserFromContext(r.Context())
	connID, err := parsePathInt64(r, "id")
	if err != nil {
		writeDomainError(w, err)
		return
	}

	var body struct {
		Statements []string `json:"statements"`
	}
	if err := decodeJSON(r, &body); err != nil {
		writeError(w, http.StatusBadRequest, "Payload inválido")
		return
	}

	diagnostics, err := h.validateQuery.Execute(r.Context(), query.ValidateQueryInput{
		Actor:        user,
		ConnectionID: connID,
		Statements:   body.Statements,
	})
	if err != nil {
		writeDomainError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"diagnostics": diagnostics})
}
