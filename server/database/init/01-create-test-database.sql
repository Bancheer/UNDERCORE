-- Runs once inside the Docker container, after undercore_dev has been created.
-- Integration tests use this separate database, so they never touch development data.
CREATE DATABASE undercore_test OWNER undercore;
