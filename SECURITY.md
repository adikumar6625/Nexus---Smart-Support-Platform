# Nexus security

The gateway checks access tokens on protected routes. Product creation requires an administrator claim from the Auth service. Order history checks that the requested user matches the verified caller. Keep downstream services private in every environment because they trust the identity forwarded over the service network.

Auth is limited by the observed connection IP and Chat by authenticated user, using per-instance fixed windows. Validate IP behavior behind a hosting proxy before public operation. Order checkout uses catalog prices and validates item IDs and quantities. PostgreSQL queries use parameters. Auth hashes passwords with bcrypt and validates its byte limit. The browser receives no Gemini credential. An exact order-status prompt is handled without exposing order records to an LLM.

Production work still needed includes distributed rate limits, refresh-token rotation and revocation, stronger service authentication, admin auditing, and complete health/readiness and data validation. The current browser token is stored in localStorage. General Gemini replies remain probabilistic and should not be treated as verified store data. Search and inventory controls are pending.
