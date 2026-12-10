# API integrations

This document tracks the integration work that must be completed before real publishing is enabled.

## Instagram

Use the current Instagram Platform API and verify the Instagram Login flow for eligible Professional accounts. Confirm the currently required permissions, supported account types, media container lifecycle, Reel publishing endpoint, polling behavior, and publishing limits from Meta's official documentation. Do not assume a Facebook Page is required if using the Instagram Login path; validate the exact chosen flow.

## YouTube

Use Google OAuth with the minimum required YouTube Data API scope (expected: `youtube.upload`). Implement resumable uploads, refresh-token handling, video metadata, privacy settings, processing status, quota handling, and clear user-facing errors. Verify current API policy and quota requirements.

## Facebook Pages

Facebook is optional. Implement Page discovery and Page/Reel publishing only for users who authorize an eligible Page. Verify current Meta permissions, app review requirements, API version, and Reel publishing flow.

## Shared publishing behavior

- Each platform job is independent.
- Use a unique idempotency key for each user publish action.
- Never retry a provider operation blindly if the previous attempt may have succeeded; reconcile provider state first.
- Persist provider IDs and normalized errors.
- Do not log tokens, signed upload URLs, or sensitive payloads.
- Verify video requirements against current official docs before validating uploads.
- Test with development accounts before requesting production permissions.

No social provider integration is active in the foundation release.
