-- No existing role assignments change. fullAccess continues to cover both operations.
ALTER TYPE "roles" ADD VALUE 'historyGet';
ALTER TYPE "roles" ADD VALUE 'historyDelete';
