-- 保留現有回饋；舊資料 title 為 NULL，由 API 顯示原有內容摘要。
ALTER TABLE feedback ADD COLUMN title TEXT;
