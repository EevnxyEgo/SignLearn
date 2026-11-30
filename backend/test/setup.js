// Loaded before every test file so unit tests never depend on a local .env.
// The database URL only has to be present: the pg pool connects lazily and
// unit tests never issue a query.
process.env.NODE_ENV = "test";
process.env.DATABASE_URL = "postgresql://test:test@127.0.0.1:5432/signlearn_test";
process.env.JWT_ACCESS_SECRET = "unit-test-secret-0123456789abcdef0123456789abcdef";
