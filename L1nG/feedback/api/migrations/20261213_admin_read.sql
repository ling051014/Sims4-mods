-- Existing cases start read; future initial reports and player replies are unread.
CREATE TABLE IF NOT EXISTS admin_feedback_read (
 feedback_id TEXT PRIMARY KEY REFERENCES feedback(id) ON DELETE CASCADE,
 read_count INTEGER NOT NULL DEFAULT 0 CHECK(read_count>=0),
 manual_unread INTEGER NOT NULL DEFAULT 0 CHECK(manual_unread IN (0,1))
);
INSERT OR IGNORE INTO admin_feedback_read(feedback_id,read_count)
 SELECT f.id,1+(SELECT count(*) FROM replies r WHERE r.feedback_id=f.id AND r.author='player') FROM feedback f;
