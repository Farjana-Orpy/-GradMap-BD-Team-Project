CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  name TEXT,
  hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  created TEXT DEFAULT CURRENT_TIMESTAMP,
  role TEXT DEFAULT 'student'
);
CREATE TABLE IF NOT EXISTS sessions (
  tokenhash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS profiles (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  data TEXT NOT NULL DEFAULT '{}'
);
CREATE TABLE IF NOT EXISTS saved (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  program_id TEXT NOT NULL,
  university TEXT NOT NULL,
  created TEXT DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(user_id, program_id)
);
CREATE TABLE IF NOT EXISTS applications (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  program_id TEXT NOT NULL,
  university TEXT NOT NULL,
  stage TEXT NOT NULL DEFAULT 'Researching',
  notes TEXT NOT NULL DEFAULT '',
  updated TEXT DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(user_id, program_id)
);
CREATE TABLE IF NOT EXISTS tasks (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  task_id TEXT NOT NULL,
  label TEXT NOT NULL,
  done INTEGER NOT NULL DEFAULT 0,
  updated TEXT DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(user_id, task_id)
);
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  program_id TEXT NOT NULL,
  date TEXT NOT NULL,
  offset_days INTEGER NOT NULL,
  title TEXT NOT NULL,
  read INTEGER DEFAULT 0,
  created TEXT DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, program_id, date, offset_days)
);
CREATE TABLE IF NOT EXISTS added_programmes (
  id TEXT PRIMARY KEY,
  payload TEXT NOT NULL,
  added TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS requirement_progress (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  program_id TEXT NOT NULL,
  section_title TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'To do',
  updated TEXT DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(user_id, program_id, section_title)
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, read);
CREATE INDEX IF NOT EXISTS idx_saved_user ON saved(user_id, created);
CREATE INDEX IF NOT EXISTS idx_sessions_expiry ON sessions(expires);
