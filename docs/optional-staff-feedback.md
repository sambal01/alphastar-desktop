# Optional patient feedback

The shared chat lifecycle accepts an absent rating and optional comment when a patient ends a conversation. It still validates explicit ratings, text length, ownership, conversation cycles and idempotent retries. The desktop history hides blank feedback and labels a comment without a rating as Patient feedback, never Not helpful. Explicit Like/Dislike labels and read-only transcripts remain unchanged.

The backend submodule carries the matching optional-feedback contract. The focused release excludes unrelated working-tree chat identity, queue, dashboard and profile changes. Restart the desktop/backend development processes to load local source changes; this release does not create a new desktop installer.

Verification: synthetic API lifecycle tests, neutral/escaped desktop feedback tests and isolated-release test results recorded with the matching mobile/website release. No valid live conversation or patient data is changed for testing.
