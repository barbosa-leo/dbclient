package domain

import "time"

type Role string

const (
	RoleAdmin  Role = "admin"
	RoleMember Role = "member"
)

func (r Role) IsValid() bool {
	return r == RoleAdmin || r == RoleMember
}

type AccessLevel string

const (
	AccessRead  AccessLevel = "read"
	AccessWrite AccessLevel = "write"
)

func (l AccessLevel) IsValid() bool {
	return l == AccessRead || l == AccessWrite
}

func (l AccessLevel) Allows(required AccessLevel) bool {
	switch l {
	case AccessWrite:
		return required == AccessRead || required == AccessWrite
	case AccessRead:
		return required == AccessRead
	default:
		return false
	}
}

type EnvironmentAccess struct {
	EnvironmentID int64       `json:"environmentId"`
	Level         AccessLevel `json:"level"`
}

type User struct {
	ID                 int64               `json:"id"`
	Name               string              `json:"name"`
	Email              string              `json:"email"`
	PasswordHash       string              `json:"-"`
	Role               Role                `json:"role"`
	MustChangePassword bool                `json:"mustChangePassword"`
	Environments       []EnvironmentAccess `json:"environments"`
}

type Session struct {
	Token     string
	UserID    int64
	ExpiresAt time.Time
}

type ExecutionKind string

const (
	ExecutionKindQuery  ExecutionKind = "query"
	ExecutionKindScript ExecutionKind = "script"
)

func (k ExecutionKind) IsValid() bool {
	return k == ExecutionKindQuery || k == ExecutionKindScript
}

type ExecutionRecord struct {
	ID             int64         `json:"id"`
	UserID         int64         `json:"-"`
	UserEmail      string        `json:"userEmail"`
	Kind           ExecutionKind `json:"kind"`
	ConnectionID   int64         `json:"connectionId"`
	ConnectionName string        `json:"connectionName"`
	Database       string        `json:"database"`
	SQL            string        `json:"sql,omitempty"`
	FileName       string        `json:"fileName,omitempty"`
	FileSize       int64         `json:"fileSize,omitempty"`
	Success        bool          `json:"success"`
	Error          string        `json:"error,omitempty"`
	DurationMs     int64         `json:"durationMs"`
	CreatedAt      time.Time     `json:"createdAt"`
}

type ExecutionHistoryFilter struct {
	Kind   ExecutionKind
	UserID *int64
	Limit  int
	Since  *time.Time
}

type Settings struct {
	MaxFileSize          int64 `json:"maxFileSize"`
	HistoryEnabled       bool  `json:"historyEnabled"`
	HistoryRetentionDays int   `json:"historyRetentionDays"`
}

type SSLMode string

const (
	SSLModeDisable    SSLMode = "disable"
	SSLModeAllow      SSLMode = "allow"
	SSLModePrefer     SSLMode = "prefer"
	SSLModeRequire    SSLMode = "require"
	SSLModeVerifyCA   SSLMode = "verify-ca"
	SSLModeVerifyFull SSLMode = "verify-full"
)

func (m SSLMode) IsValid() bool {
	switch m {
	case SSLModeDisable, SSLModeAllow, SSLModePrefer, SSLModeRequire, SSLModeVerifyCA, SSLModeVerifyFull:
		return true
	default:
		return false
	}
}

type Environment struct {
	ID   int64  `json:"id"`
	Name string `json:"name"`
}

type Connection struct {
	ID                        int64   `json:"id"`
	EnvironmentID             int64   `json:"environmentId"`
	Name                      string  `json:"name"`
	Host                      string  `json:"host"`
	Port                      int     `json:"port"`
	Database                  string  `json:"database"`
	Username                  string  `json:"username"`
	EncryptedPassword         string  `json:"-"`
	ReadOnlyUsername          string  `json:"readOnlyUsername"`
	EncryptedReadOnlyPassword string  `json:"-"`
	SSLMode                   SSLMode `json:"sslMode"`
}

func (c Connection) HasReadOnlyCredentials() bool {
	return c.ReadOnlyUsername != "" && c.EncryptedReadOnlyPassword != ""
}

type ConnectionCredentials struct {
	Host     string
	Port     int
	Database string
	Username string
	Password string
	SSLMode  SSLMode
}

type TableKind string

const (
	TableKindTable            TableKind = "table"
	TableKindView             TableKind = "view"
	TableKindMaterializedView TableKind = "materialized_view"
)

type TableInfo struct {
	Name string    `json:"name"`
	Kind TableKind `json:"kind"`
}

type SchemaInfo struct {
	Name       string      `json:"name"`
	Tables     []TableInfo `json:"tables"`
	Procedures []string    `json:"procedures"`
	Functions  []string    `json:"functions"`
	Triggers   []string    `json:"triggers"`
}

type ColumnInfo struct {
	Name         string  `json:"name"`
	DataType     string  `json:"dataType"`
	Nullable     bool    `json:"nullable"`
	DefaultValue *string `json:"defaultValue"`
	IsPrimaryKey bool    `json:"isPrimaryKey"`
}

type ForeignKeyInfo struct {
	Name             string `json:"name"`
	Column           string `json:"column"`
	ReferencedSchema string `json:"referencedSchema"`
	ReferencedTable  string `json:"referencedTable"`
	ReferencedColumn string `json:"referencedColumn"`
	OnUpdate         string `json:"onUpdate"`
	OnDelete         string `json:"onDelete"`
}

type IndexInfo struct {
	Name      string   `json:"name"`
	Columns   []string `json:"columns"`
	IsUnique  bool     `json:"isUnique"`
	IsPrimary bool     `json:"isPrimary"`
	Method    string   `json:"method"`
}

type TableStructureInfo struct {
	Columns     []ColumnInfo     `json:"columns"`
	ForeignKeys []ForeignKeyInfo `json:"foreignKeys"`
	Indexes     []IndexInfo      `json:"indexes"`
}

type QueryResult struct {
	Columns      []string `json:"columns"`
	Rows         [][]any  `json:"rows"`
	RowsAffected *int64   `json:"rowsAffected"`
	DurationMs   int64    `json:"durationMs"`
}

type SQLDiagnosticSeverity string

const (
	SQLDiagnosticError   SQLDiagnosticSeverity = "error"
	SQLDiagnosticWarning SQLDiagnosticSeverity = "warning"
)

type SQLDiagnostic struct {
	Statement int                   `json:"statement"`
	Position  int                   `json:"position"`
	Message   string                `json:"message"`
	Code      string                `json:"code"`
	Severity  SQLDiagnosticSeverity `json:"severity"`
}

type JobKind string

const (
	JobKindScript     JobKind = "script"
	JobKindDumpExport JobKind = "dump_export"
	JobKindDumpImport JobKind = "dump_import"
)

type JobStatus string

const (
	JobStatusPending JobStatus = "pending"
	JobStatusRunning JobStatus = "running"
	JobStatusDone    JobStatus = "done"
	JobStatusFailed  JobStatus = "failed"
)

type Job struct {
	ID             string    `json:"id"`
	Kind           JobKind   `json:"kind"`
	Status         JobStatus `json:"status"`
	Progress       int       `json:"progress"`
	FileName       string    `json:"fileName"`
	FilePath       string    `json:"-"`
	UserID         int64     `json:"userId"`
	ConnectionID   int64     `json:"connectionId"`
	ConnectionName string    `json:"connectionName"`
	DatabaseName   string    `json:"databaseName"`
	SizeBytes      int64     `json:"sizeBytes"`
	CreatedAt      time.Time `json:"createdAt"`
	Error          *string   `json:"error"`
}
