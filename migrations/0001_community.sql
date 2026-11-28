PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS community_config (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS community_videos (
  id TEXT PRIMARY KEY CHECK(length(id) = 11),
  title TEXT NOT NULL,
  author TEXT,
  duration INTEGER,
  max_quality TEXT,
  live INTEGER NOT NULL DEFAULT 0,
  likes INTEGER NOT NULL DEFAULT 0 CHECK(likes >= 0),
  flags INTEGER NOT NULL DEFAULT 0 CHECK(flags >= 0),
  created_at INTEGER NOT NULL DEFAULT(unixepoch())
);
CREATE INDEX IF NOT EXISTS community_ranking ON community_videos(likes DESC, created_at DESC, id);
CREATE TABLE IF NOT EXISTS community_votes (
  video_id TEXT NOT NULL REFERENCES community_videos(id) ON DELETE CASCADE,
  voter TEXT NOT NULL,
  value INTEGER NOT NULL CHECK(value IN (-1, 1)),
  PRIMARY KEY(video_id, voter)
);
CREATE TRIGGER IF NOT EXISTS community_vote_insert AFTER INSERT ON community_votes BEGIN
  UPDATE community_videos SET likes = likes + (NEW.value = 1), flags = flags + (NEW.value = -1) WHERE id = NEW.video_id;
END;
CREATE TRIGGER IF NOT EXISTS community_vote_update AFTER UPDATE OF value ON community_votes BEGIN
  UPDATE community_videos SET likes = likes - (OLD.value = 1) + (NEW.value = 1), flags = flags - (OLD.value = -1) + (NEW.value = -1) WHERE id = NEW.video_id;
END;
CREATE TRIGGER IF NOT EXISTS community_vote_delete AFTER DELETE ON community_votes BEGIN
  UPDATE community_videos SET likes = likes - (OLD.value = 1), flags = flags - (OLD.value = -1) WHERE id = OLD.video_id;
END;
CREATE TABLE IF NOT EXISTS community_limits (
  key TEXT NOT NULL,
  window INTEGER NOT NULL,
  hits INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(key, window)
);
CREATE INDEX IF NOT EXISTS community_limits_expiry ON community_limits(window);
