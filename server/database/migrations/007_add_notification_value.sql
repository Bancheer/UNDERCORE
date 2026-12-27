-- The number of the event: money for a loss and a budget, percent for ROI.
-- It is separate from the text, so the interface can format and color it.
-- NULL for events without a number, such as a synchronization.
ALTER TABLE notifications ADD COLUMN value NUMERIC(14, 2);
