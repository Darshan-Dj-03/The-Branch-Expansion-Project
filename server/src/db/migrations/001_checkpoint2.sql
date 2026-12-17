CREATE TABLE sensor_readings (
  id TEXT PRIMARY KEY,
  branch_id TEXT NOT NULL,
  device_id TEXT NOT NULL,
  metric TEXT NOT NULL,
  value REAL NOT NULL,
  unit TEXT NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('simulated', 'hardware')),
  status TEXT NOT NULL CHECK (status IN ('normal', 'elevated', 'high')),
  recorded_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX sensor_readings_branch_metric_time
  ON sensor_readings(branch_id, metric, recorded_at DESC);

CREATE TABLE resources (
  id TEXT PRIMARY KEY,
  branch_id TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  total_quantity INTEGER NOT NULL CHECK (total_quantity >= 0),
  allocated_quantity INTEGER NOT NULL DEFAULT 0 CHECK (allocated_quantity >= 0 AND allocated_quantity <= total_quantity),
  unit TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(branch_id, name)
);

CREATE TABLE resource_requests (
  id TEXT PRIMARY KEY,
  branch_id TEXT NOT NULL,
  resource_id TEXT NOT NULL REFERENCES resources(id),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  reason TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'rejected')),
  requested_at TEXT NOT NULL,
  decided_at TEXT,
  decision_note TEXT
);
CREATE INDEX resource_requests_branch_time
  ON resource_requests(branch_id, requested_at DESC);
