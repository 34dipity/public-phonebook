---
date: 2026-12-25
status: proposed
---

# Manage account notifications outside app delivery

## Context

[Independent delivery operations](select-delivery-operations-independently-from-required-checks.md) include account notifications and uptime checks.
The app defaults differ from the live notification settings.
The site no longer uses Better Stack.

## Decision

Manage the five existing notification policies in [worker-sites](https://github.com/34dipity/worker-sites).
Remove app commands and workflow jobs that write configuration or request credentials for retired operations.
Preserve delivery records, status checks, and recovery.
Keep the four retired adapter paths out of mobile version proposals when reading Git history.

## Alternatives

Keeping the app workflow would preserve its approval path but leave two tools able to update the same policies.

## Consequences

Notification changes require a separate Terraform review.
Historical delivery records may still name the retired operations.

## Confirmation

[Stop app writes and reconcile interrupted attempts](../delivery.md#account-notifications) before the final Terraform plan.
Require an empty plan after importing the policies.
Check that app workflows request no configuration credentials and still select active operations.
Revisit the split if a policy must change with an app release.
